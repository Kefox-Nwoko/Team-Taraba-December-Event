import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  hashPhoneNumber,
  maskPhoneNumber,
  normalizePhoneNumber,
  type BlockedNumber,
  type ExtractedMember,
  type GroupMember,
} from '../../shared/members.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { stampAdminActionInBatch } from './admin.ts';

const MEMBERS_COLLECTION = 'members';
const MEMBER_REGISTRY_COLLECTION = 'memberRegistry';
const BLOCKED_NUMBERS_COLLECTION = 'blockedNumbers';
const BLOCKED_REGISTRY_COLLECTION = 'blockedRegistry';

const GUEST_CLIENT_ID_KEY = 'taraba_guest_client_id';
const GUEST_PROFILE_KEY = 'taraba_guest_profile';

export type MemberAuthErrorCode = 'invalidPhone' | 'blocked';

export class MemberAuthError extends Error {
  code: MemberAuthErrorCode;

  constructor(code: MemberAuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'MemberAuthError';
    this.code = code;
  }
}

export interface GuestProfile {
  clientId: string;
  phoneHash?: string;
  phoneNumber?: string;
  maskedPhone?: string;
  displayName?: string;
  school?: string;
  graduationClass?: string;
}

export function getOrCreateGuestClientId(): string {
  if (typeof window === 'undefined') {
    return 'guest-ssr';
  }
  try {
    const existing = window.localStorage.getItem(GUEST_CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const created = `guest-${randomPart}`.slice(0, 64);
    window.localStorage.setItem(GUEST_CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `guest-${Date.now().toString(36)}`;
  }
}

export function readGuestProfile(): GuestProfile {
  const clientId = getOrCreateGuestClientId();
  if (typeof window === 'undefined') {
    return { clientId };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return { clientId };
    const parsed = JSON.parse(raw) as Partial<GuestProfile>;
    return {
      clientId,
      phoneHash: typeof parsed.phoneHash === 'string' ? parsed.phoneHash : undefined,
      phoneNumber: typeof parsed.phoneNumber === 'string' ? parsed.phoneNumber : undefined,
      maskedPhone: typeof parsed.maskedPhone === 'string' ? parsed.maskedPhone : undefined,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : undefined,
      school: typeof parsed.school === 'string' ? parsed.school : undefined,
      graduationClass:
        typeof parsed.graduationClass === 'string' ? parsed.graduationClass : undefined,
    };
  } catch {
    return { clientId };
  }
}

export function saveGuestProfile(profile: Partial<GuestProfile>): GuestProfile {
  const current = readGuestProfile();
  const next: GuestProfile = {
    ...current,
    ...profile,
    clientId: current.clientId,
  };
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota/privacy restrictions
  }
  return next;
}

export type PhoneBlockCheckResult =
  | {
      status: 'allowed';
      normalizedPhone: string;
      phoneHash: string;
      maskedPhone: string;
      displayName: string;
    }
  | { status: 'invalidPhone' }
  | { status: 'blocked' };

/**
 * Checks whether a WhatsApp phone number is valid and not blocked in Firestore `/blockedRegistry`.
 * Also optionally reads any pre-loaded display name from `/memberRegistry`.
 */
export async function checkPhoneBlockStatus(
  rawPhone: string,
): Promise<PhoneBlockCheckResult> {
  const normalized = normalizePhoneNumber(rawPhone);
  if (!normalized) {
    return { status: 'invalidPhone' };
  }

  const phoneHash = await hashPhoneNumber(normalized);
  const blockedPath = `${BLOCKED_REGISTRY_COLLECTION}/${phoneHash}`;

  try {
    const blockedSnap = await getDoc(doc(db, BLOCKED_REGISTRY_COLLECTION, phoneHash));
    if (blockedSnap.exists() && blockedSnap.data().blocked === true) {
      return { status: 'blocked' };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, blockedPath);
  }

  let displayName = '';
  try {
    const registrySnap = await getDoc(doc(db, MEMBER_REGISTRY_COLLECTION, phoneHash));
    if (registrySnap.exists() && registrySnap.data().active === true) {
      const rawName = registrySnap.data().displayName;
      if (typeof rawName === 'string') {
        displayName = rawName.slice(0, 120);
      }
    }
  } catch {
    // Reference list lookup is optional
  }

  return {
    status: 'allowed',
    normalizedPhone: normalized,
    phoneHash,
    maskedPhone: maskPhoneNumber(normalized),
    displayName,
  };
}

/**
 * Validates and verifies directly against Firestore (no Firebase Auth required)
 * that the guest's WhatsApp number is not blocked.
 */
export async function verifyGuestPhoneNotBlocked(
  rawPhone: string,
  profile?: {
    displayName?: string;
    school?: string;
    graduationClass?: string;
  },
): Promise<GuestProfile> {
  const statusResult = await checkPhoneBlockStatus(rawPhone);
  if (statusResult.status === 'invalidPhone') {
    throw new MemberAuthError('invalidPhone');
  }
  if (statusResult.status === 'blocked') {
    throw new MemberAuthError('blocked');
  }

  return saveGuestProfile({
    phoneHash: statusResult.phoneHash,
    phoneNumber: statusResult.normalizedPhone,
    maskedPhone: statusResult.maskedPhone,
    displayName: profile?.displayName?.trim() || statusResult.displayName || '',
    school: profile?.school?.trim() || '',
    graduationClass: profile?.graduationClass?.trim() || '',
  });
}

function mapDocToGroupMember(id: string, data: Record<string, unknown>): GroupMember {
  return {
    phoneHash: typeof data.phoneHash === 'string' ? data.phoneHash : id,
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    active: data.active === true,
    source: data.source === 'manual' ? 'manual' : 'extracted',
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
  };
}

function mapDocToBlockedNumber(id: string, data: Record<string, unknown>): BlockedNumber {
  return {
    phoneHash: typeof data.phoneHash === 'string' ? data.phoneHash : id,
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    reason: typeof data.reason === 'string' ? data.reason : '',
    blockedByUid: typeof data.blockedByUid === 'string' ? data.blockedByUid : '',
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
  };
}

export function subscribeGroupMembers(
  onData: (members: GroupMember[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, MEMBERS_COLLECTION),
    where('addedByUid', '>=', ''),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const members = snapshot.docs
        .map((docSnap) => mapDocToGroupMember(docSnap.id, docSnap.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(members);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MEMBERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribeBlockedNumbers(
  onData: (blockedNumbers: BlockedNumber[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, BLOCKED_NUMBERS_COLLECTION),
    where('blockedByUid', '>=', ''),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => mapDocToBlockedNumber(docSnap.id, docSnap.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BLOCKED_NUMBERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function blockPhoneNumberInFirestore(
  input: { phoneNumber: string; displayName?: string; reason?: string },
  adminKeyHash: string,
): Promise<BlockedNumber> {
  const normalized = normalizePhoneNumber(input.phoneNumber);
  if (!normalized) {
    throw new MemberAuthError('invalidPhone');
  }

  const phoneHash = await hashPhoneNumber(normalized);
  const displayName = (input.displayName ?? '').trim().slice(0, 120);
  const reason = (input.reason ?? '').trim().slice(0, 300);
  const blockedRef = doc(db, BLOCKED_NUMBERS_COLLECTION, phoneHash);
  const registryRef = doc(db, BLOCKED_REGISTRY_COLLECTION, phoneHash);
  const path = `${BLOCKED_NUMBERS_COLLECTION}/${phoneHash}`;

  try {
    const existing = await getDoc(blockedRef);
    const nowServer = serverTimestamp();
    const nowMs = Date.now();
    const batch = writeBatch(db);

    if (existing.exists()) {
      batch.update(blockedRef, {
        phoneNumber: normalized.slice(0, 20),
        displayName:
          displayName ||
          (typeof existing.data().displayName === 'string' ? existing.data().displayName : ''),
        reason,
        blockedByUid: 'admin',
        updatedAt: nowServer,
      });
    } else {
      batch.set(blockedRef, {
        phoneHash,
        phoneNumber: normalized.slice(0, 20),
        displayName,
        reason,
        blockedByUid: 'admin',
        createdAtMs: nowMs,
        createdAt: nowServer,
        updatedAt: nowServer,
      });
    }

    batch.set(registryRef, {
      phoneHash,
      blocked: true,
      updatedAt: nowServer,
    });

    stampAdminActionInBatch(batch, adminKeyHash);
    await batch.commit();

    return {
      phoneHash,
      phoneNumber: normalized,
      displayName,
      reason,
      blockedByUid: 'admin',
      createdAtMs:
        existing.exists() && typeof existing.data().createdAtMs === 'number'
          ? existing.data().createdAtMs
          : nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unblockPhoneNumberInFirestore(
  phoneHash: string,
  adminKeyHash: string,
): Promise<void> {
  const path = `${BLOCKED_NUMBERS_COLLECTION}/${phoneHash}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, BLOCKED_NUMBERS_COLLECTION, phoneHash));
    batch.delete(doc(db, BLOCKED_REGISTRY_COLLECTION, phoneHash));
    stampAdminActionInBatch(batch, adminKeyHash);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ImportMembersResult {
  addedCount: number;
  updatedCount: number;
}

export async function importGroupMembersInFirestore(
  members: ExtractedMember[],
  source: 'extracted' | 'manual',
  adminKeyHash: string,
): Promise<ImportMembersResult> {
  const deduped = new Map<string, { phoneNumber: string; displayName: string; phoneHash: string }>();
  for (const item of members) {
    const normalized = normalizePhoneNumber(item.phoneNumber);
    if (!normalized) continue;
    const phoneHash = await hashPhoneNumber(normalized);
    const cleanedName = (item.displayName || '').trim().slice(0, 120);
    const prev = deduped.get(phoneHash);
    if (!prev || (!prev.displayName && cleanedName)) {
      deduped.set(phoneHash, {
        phoneNumber: normalized.slice(0, 20),
        displayName: cleanedName,
        phoneHash,
      });
    }
  }

  const entries = Array.from(deduped.values());
  if (entries.length === 0) {
    return { addedCount: 0, updatedCount: 0 };
  }

  const existingChecks = await Promise.all(
    entries.map(async (entry) => {
      const snap = await getDoc(doc(db, MEMBERS_COLLECTION, entry.phoneHash));
      return [
        entry.phoneHash,
        snap.exists()
          ? {
              exists: true as const,
              displayName:
                typeof snap.data().displayName === 'string' ? snap.data().displayName : '',
            }
          : { exists: false as const, displayName: '' },
      ] as const;
    }),
  );
  const existingMap = new Map(existingChecks);

  let addedCount = 0;
  let updatedCount = 0;
  const CHUNK_SIZE = 200;

  try {
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunk = entries.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      const nowServer = serverTimestamp();
      const baseMs = Date.now();

      chunk.forEach((entry, idx) => {
        const existing = existingMap.get(entry.phoneHash);
        const memberRef = doc(db, MEMBERS_COLLECTION, entry.phoneHash);
        const registryRef = doc(db, MEMBER_REGISTRY_COLLECTION, entry.phoneHash);
        const resolvedName = entry.displayName || existing?.displayName || '';

        if (existing?.exists) {
          updatedCount++;
          batch.update(memberRef, {
            phoneNumber: entry.phoneNumber,
            displayName: resolvedName,
            active: true,
            source,
            addedByUid: 'admin',
            updatedAt: nowServer,
          });
        } else {
          addedCount++;
          batch.set(memberRef, {
            phoneHash: entry.phoneHash,
            phoneNumber: entry.phoneNumber,
            displayName: resolvedName,
            active: true,
            source,
            addedByUid: 'admin',
            createdAtMs: baseMs + i + idx,
            createdAt: nowServer,
            updatedAt: nowServer,
          });
        }

        batch.set(registryRef, {
          phoneHash: entry.phoneHash,
          displayName: resolvedName,
          active: true,
          updatedAt: nowServer,
        });
      });

      stampAdminActionInBatch(batch, adminKeyHash);
      await batch.commit();
    }

    return { addedCount, updatedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEMBERS_COLLECTION);
  }
}

export async function removeGroupMemberInFirestore(
  phoneHash: string,
  adminKeyHash: string,
): Promise<void> {
  const path = `${MEMBERS_COLLECTION}/${phoneHash}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, MEMBERS_COLLECTION, phoneHash));
    batch.delete(doc(db, MEMBER_REGISTRY_COLLECTION, phoneHash));
    stampAdminActionInBatch(batch, adminKeyHash);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
