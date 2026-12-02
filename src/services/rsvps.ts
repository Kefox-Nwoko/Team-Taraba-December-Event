import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { hashPhoneNumber, normalizePhoneNumber } from '../../shared/members.ts';
import {
  rsvpDocIdForUser,
  validateRsvpInput,
  type RsvpEntry,
  type RsvpInput,
  type RsvpValidationErrorKey,
} from '../../shared/rsvp.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { stampAdminActionInBatch } from './admin.ts';

const RSVPS_COLLECTION = 'rsvps';

export class RsvpValidationError extends Error {
  errors: RsvpValidationErrorKey[];

  constructor(errors: RsvpValidationErrorKey[]) {
    super(errors.join(', '));
    this.name = 'RsvpValidationError';
    this.errors = errors;
  }
}

function mapDocToRsvp(id: string, data: Record<string, unknown>): RsvpEntry {
  return {
    id,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    fullName: typeof data.fullName === 'string' ? data.fullName.slice(0, 120) : '',
    school: typeof data.school === 'string' ? data.school.slice(0, 120) : undefined,
    graduationClass:
      typeof data.graduationClass === 'string' ? data.graduationClass.slice(0, 4) : undefined,
    attendingStatus: data.attendingStatus === 'not_coming' ? 'not_coming' : 'coming',
    notes: typeof data.notes === 'string' ? data.notes.slice(0, 300) : '',
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
  };
}

export function subscribeRsvps(
  onData: (entries: RsvpEntry[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, RSVPS_COLLECTION), where('visibility', '==', 'public'));

  return onSnapshot(
    q,
    (snapshot) => {
      const entries = snapshot.docs
        .map((docSnap) => mapDocToRsvp(docSnap.id, docSnap.data()))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, RSVPS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function fetchAuthorizedRsvpContacts(
  entries: RsvpEntry[],
  clientId: string,
  isAdmin: boolean,
): Promise<Record<string, string>> {
  const eligible = entries.filter(
    (entry) => isAdmin || (clientId && entry.authorUid === clientId),
  );
  if (eligible.length === 0) {
    return {};
  }

  const results = await Promise.all(
    eligible.map(async (entry) => {
      try {
        const snap = await getDoc(
          doc(db, RSVPS_COLLECTION, entry.id, 'private', 'contact'),
        );
        if (snap.exists()) {
          const phone = snap.data().whatsappNumber;
          if (typeof phone === 'string' && phone.length > 0) {
            return [entry.id, phone.slice(0, 40)] as const;
          }
        }
        return [entry.id, ''] as const;
      } catch {
        return [entry.id, ''] as const;
      }
    }),
  );

  const map: Record<string, string> = {};
  for (const [id, phone] of results) {
    if (phone) {
      map[id] = phone;
    }
  }
  return map;
}

export async function saveRsvpInFirestore(
  input: RsvpInput & { whatsappNumber?: string },
  clientId: string,
  existingRsvpId?: string,
): Promise<void> {
  const validation = validateRsvpInput(input);
  if (!validation.valid || !validation.sanitized) {
    throw new RsvpValidationError(validation.errors);
  }

  const sanitized = validation.sanitized;
  const normalizedPhone = normalizePhoneNumber(input.whatsappNumber ?? '');
  if (!normalizedPhone) {
    throw new Error('Valid WhatsApp phone number required.');
  }
  const phoneHash = await hashPhoneNumber(normalizedPhone);

  const docId = existingRsvpId ?? rsvpDocIdForUser(clientId);
  const rsvpRef = doc(db, RSVPS_COLLECTION, docId);
  const contactRef = doc(db, RSVPS_COLLECTION, docId, 'private', 'contact');
  const path = `${RSVPS_COLLECTION}/${docId}`;

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(rsvpRef);
      const contactSnap = await tx.get(contactRef);
      const nowServer = serverTimestamp();

      if (existingSnap.exists()) {
        tx.update(rsvpRef, {
          fullName: sanitized.fullName.slice(0, 120),
          school: sanitized.school.slice(0, 120),
          graduationClass: sanitized.graduationClass.slice(0, 4),
          attendingStatus: sanitized.attendingStatus,
          notes: sanitized.notes.slice(0, 300),
          updatedAt: nowServer,
        });
      } else {
        tx.set(rsvpRef, {
          authorUid: clientId,
          fullName: sanitized.fullName.slice(0, 120),
          school: sanitized.school.slice(0, 120),
          graduationClass: sanitized.graduationClass.slice(0, 4),
          attendingStatus: sanitized.attendingStatus,
          notes: sanitized.notes.slice(0, 300),
          visibility: 'public',
          createdAtMs: Date.now(),
          createdAt: nowServer,
          updatedAt: nowServer,
        });
      }

      if (contactSnap.exists()) {
        tx.update(contactRef, {
          phoneHash,
          whatsappNumber: normalizedPhone.slice(0, 40),
          updatedAt: nowServer,
        });
      } else {
        tx.set(contactRef, {
          authorUid:
            existingSnap.exists() && typeof existingSnap.data().authorUid === 'string'
              ? existingSnap.data().authorUid
              : clientId,
          phoneHash,
          whatsappNumber: normalizedPhone.slice(0, 40),
          createdAt: nowServer,
          updatedAt: nowServer,
        });
      }
    });
  } catch (error) {
    if (error instanceof RsvpValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeOwnRsvpInFirestore(id: string): Promise<void> {
  const path = `${RSVPS_COLLECTION}/${id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, RSVPS_COLLECTION, id), {
      visibility: 'removed',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteRsvpInFirestore(
  id: string,
  adminKeyHash: string,
): Promise<void> {
  const path = `${RSVPS_COLLECTION}/${id}`;
  const rsvpRef = doc(db, RSVPS_COLLECTION, id);
  const contactRef = doc(db, RSVPS_COLLECTION, id, 'private', 'contact');
  try {
    const contactSnap = await getDoc(contactRef);
    const batch = writeBatch(db);
    if (contactSnap.exists()) {
      batch.delete(contactRef);
    }
    batch.delete(rsvpRef);
    stampAdminActionInBatch(batch, adminKeyHash);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
