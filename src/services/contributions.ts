import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { hashPhoneNumber, normalizePhoneNumber } from '../../shared/members.ts';
import {
  computeMenuStats,
  DISH_TO_CATEGORY,
  PAYMENT_MODES,
  RICE_MAX_VARIETIES,
  SOUP_MAX_VARIETIES,
  validateContributionInput,
  type Contribution,
  type ContributionInput,
  type MenuStats,
  type PaymentMode,
  type PaymentStatus,
  type ValidationErrorKey,
} from '../../shared/menu.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { stampAdminActionInTransaction } from './admin.ts';

const CONTRIBUTIONS_COLLECTION = 'contributions';
const META_COLLECTION = 'potluckMeta';
const MENU_CAPS_DOC_ID = 'menuCaps';

export class ContributionValidationError extends Error {
  errors: ValidationErrorKey[];

  constructor(errors: ValidationErrorKey[]) {
    super(errors.join(', '));
    this.name = 'ContributionValidationError';
    this.errors = errors;
  }
}

function generateValidContributionId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  return `contrib-${Date.now()}-${randomPart}`.slice(0, 128);
}

function mapDocToContribution(id: string, data: Record<string, unknown>): Contribution {
  const contributionType =
    data.contributionType === 'Cash for drinks & service'
      ? 'Cash for drinks & service'
      : 'Bringing food';

  const paymentStatus =
    contributionType === 'Cash for drinks & service'
      ? data.paymentStatus === 'paid'
        ? 'paid'
        : 'pending'
      : undefined;

  const rawMode = typeof data.paymentMode === 'string' ? data.paymentMode : '';
  const paymentMode =
    contributionType === 'Cash for drinks & service'
      ? PAYMENT_MODES.includes(rawMode as PaymentMode)
        ? (rawMode as PaymentMode)
        : 'Cash'
      : undefined;

  const cashAmount =
    contributionType === 'Cash for drinks & service' && typeof data.cashAmount === 'number'
      ? data.cashAmount
      : undefined;

  return {
    id,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    fullName: typeof data.fullName === 'string' ? data.fullName.slice(0, 120) : '',
    school: typeof data.school === 'string' ? data.school.slice(0, 120) : undefined,
    graduationClass:
      typeof data.graduationClass === 'string' ? data.graduationClass.slice(0, 4) : undefined,
    whatsappNumber: '',
    contributionType,
    dishes: Array.isArray(data.dishes)
      ? data.dishes.filter((d): d is string => typeof d === 'string').slice(0, 30)
      : [],
    servingQuantity:
      typeof data.servingQuantity === 'string' ? data.servingQuantity.slice(0, 120) : '',
    ...(typeof cashAmount === 'number' ? { cashAmount } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
    ...(paymentMode ? { paymentMode } : {}),
    notes: typeof data.notes === 'string' ? data.notes.slice(0, 500) : '',
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
  };
}

export function subscribeContributions(
  onData: (entries: Contribution[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, CONTRIBUTIONS_COLLECTION),
    where('visibility', '==', 'public'),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries = snapshot.docs
        .map((docSnap) => mapDocToContribution(docSnap.id, docSnap.data()))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CONTRIBUTIONS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function fetchAuthorizedContacts(
  entries: Contribution[],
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
          doc(db, CONTRIBUTIONS_COLLECTION, entry.id, 'private', 'contact'),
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

export async function createContributionInFirestore(
  input: ContributionInput,
  clientId: string,
  currentStats: MenuStats,
): Promise<void> {
  const preValidation = validateContributionInput(input, currentStats);
  if (!preValidation.valid || !preValidation.sanitized) {
    throw new ContributionValidationError(preValidation.errors);
  }

  const sanitized = preValidation.sanitized;
  const normalizedPhone = normalizePhoneNumber(sanitized.whatsappNumber);
  if (!normalizedPhone) {
    throw new Error('Valid WhatsApp phone number required.');
  }
  const phoneHash = await hashPhoneNumber(normalizedPhone);

  const docId = generateValidContributionId();
  const contribRef = doc(db, CONTRIBUTIONS_COLLECTION, docId);
  const contactRef = doc(db, CONTRIBUTIONS_COLLECTION, docId, 'private', 'contact');
  const menuCapsRef = doc(db, META_COLLECTION, MENU_CAPS_DOC_ID);

  try {
    await runTransaction(db, async (tx) => {
      const capsSnap = await tx.get(menuCapsRef);
      const existingData = capsSnap.exists() ? capsSnap.data() : null;
      const currentRice = Array.isArray(existingData?.riceVarieties)
        ? existingData.riceVarieties.filter((d): d is string => typeof d === 'string')
        : [];
      const currentSoup = Array.isArray(existingData?.soupVarieties)
        ? existingData.soupVarieties.filter((d): d is string => typeof d === 'string')
        : [];
      const existingSeeded = existingData?.seeded === true;

      const projectedRice = new Set(currentRice);
      const projectedSoup = new Set(currentSoup);

      if (sanitized.contributionType === 'Bringing food') {
        for (const dish of sanitized.dishes) {
          const cat = DISH_TO_CATEGORY[dish];
          if (cat?.id === 'rice') {
            projectedRice.add(dish);
          } else if (cat?.id === 'soup') {
            projectedSoup.add(dish);
          }
        }

        const capErrors: ValidationErrorKey[] = [];
        if (projectedRice.size > RICE_MAX_VARIETIES) {
          capErrors.push('riceCapExceeded');
        }
        if (projectedSoup.size > SOUP_MAX_VARIETIES) {
          capErrors.push('soupCapExceeded');
        }
        if (capErrors.length > 0) {
          throw new ContributionValidationError(capErrors);
        }
      }

      const nowMs = Date.now();
      const nowServer = serverTimestamp();

      tx.set(menuCapsRef, {
        riceVarieties: Array.from(projectedRice).slice(0, RICE_MAX_VARIETIES),
        soupVarieties: Array.from(projectedSoup).slice(0, SOUP_MAX_VARIETIES),
        visibility: 'public',
        seeded: existingSeeded,
        updatedAt: nowServer,
      });

      tx.set(contribRef, {
        authorUid: clientId,
        fullName: sanitized.fullName.slice(0, 120),
        school: sanitized.school.slice(0, 120),
        graduationClass: sanitized.graduationClass.slice(0, 4),
        contributionType: sanitized.contributionType,
        dishes: sanitized.dishes.slice(0, 30),
        servingQuantity: sanitized.servingQuantity.slice(0, 120),
        cashAmount: sanitized.cashAmount,
        paymentStatus:
          sanitized.contributionType === 'Cash for drinks & service'
            ? sanitized.paymentStatus ?? 'pending'
            : '',
        paymentMode:
          sanitized.contributionType === 'Cash for drinks & service'
            ? sanitized.paymentMode ?? 'Cash'
            : '',
        notes: sanitized.notes.slice(0, 500),
        visibility: 'public',
        createdAtMs: nowMs,
        createdAt: nowServer,
        updatedAt: nowServer,
      });

      tx.set(contactRef, {
        authorUid: clientId,
        phoneHash,
        whatsappNumber: normalizedPhone.slice(0, 40),
        createdAt: nowServer,
        updatedAt: nowServer,
      });
    });
  } catch (error) {
    if (error instanceof ContributionValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `${CONTRIBUTIONS_COLLECTION}/${docId}`);
  }
}

export async function updateContributionInFirestore(
  id: string,
  input: ContributionInput,
  clientId: string,
  allContributions: Contribution[],
): Promise<void> {
  const remaining = allContributions.filter((entry) => entry.id !== id);
  const statsWithoutTarget = computeMenuStats(remaining);
  const preValidation = validateContributionInput(input, statsWithoutTarget);
  if (!preValidation.valid || !preValidation.sanitized) {
    throw new ContributionValidationError(preValidation.errors);
  }

  const sanitized = preValidation.sanitized;
  const normalizedPhone = normalizePhoneNumber(sanitized.whatsappNumber);
  if (!normalizedPhone) {
    throw new Error('Valid WhatsApp phone number required.');
  }
  const phoneHash = await hashPhoneNumber(normalizedPhone);

  const contribRef = doc(db, CONTRIBUTIONS_COLLECTION, id);
  const contactRef = doc(db, CONTRIBUTIONS_COLLECTION, id, 'private', 'contact');
  const menuCapsRef = doc(db, META_COLLECTION, MENU_CAPS_DOC_ID);

  try {
    await runTransaction(db, async (tx) => {
      const contribSnap = await tx.get(contribRef);
      if (!contribSnap.exists()) {
        throw new Error('Contribution not found.');
      }

      const existingContrib = contribSnap.data();
      if (existingContrib.authorUid !== clientId) {
        throw new Error('Only the contributor can edit this entry.');
      }

      const capsSnap = await tx.get(menuCapsRef);
      const existingSeeded = capsSnap.exists() && capsSnap.data().seeded === true;
      const contactSnap = await tx.get(contactRef);

      const updatedContribution: Contribution = {
        id,
        authorUid: clientId,
        fullName: sanitized.fullName.slice(0, 120),
        school: sanitized.school.slice(0, 120),
        graduationClass: sanitized.graduationClass.slice(0, 4),
        whatsappNumber: '',
        contributionType: sanitized.contributionType,
        dishes: sanitized.dishes.slice(0, 30),
        servingQuantity: sanitized.servingQuantity.slice(0, 120),
        cashAmount: sanitized.cashAmount,
        ...(sanitized.contributionType === 'Cash for drinks & service'
          ? {
              paymentStatus: sanitized.paymentStatus ?? 'pending',
              paymentMode: sanitized.paymentMode ?? 'Cash',
            }
          : {}),
        notes: sanitized.notes.slice(0, 500),
        createdAtMs:
          typeof existingContrib.createdAtMs === 'number'
            ? existingContrib.createdAtMs
            : Date.now(),
      };

      const nextStats = computeMenuStats([...remaining, updatedContribution]);
      const capErrors: ValidationErrorKey[] = [];
      if (nextStats.riceCount > RICE_MAX_VARIETIES) {
        capErrors.push('riceCapExceeded');
      }
      if (nextStats.soupCount > SOUP_MAX_VARIETIES) {
        capErrors.push('soupCapExceeded');
      }
      if (capErrors.length > 0) {
        throw new ContributionValidationError(capErrors);
      }

      const nowServer = serverTimestamp();

      tx.set(menuCapsRef, {
        riceVarieties: nextStats.claimedRiceVarieties.slice(0, RICE_MAX_VARIETIES),
        soupVarieties: nextStats.claimedSoupVarieties.slice(0, SOUP_MAX_VARIETIES),
        visibility: 'public',
        seeded: existingSeeded,
        updatedAt: nowServer,
      });

      tx.update(contribRef, {
        fullName: updatedContribution.fullName,
        school: updatedContribution.school,
        graduationClass: updatedContribution.graduationClass,
        contributionType: updatedContribution.contributionType,
        dishes: updatedContribution.dishes,
        servingQuantity: updatedContribution.servingQuantity,
        cashAmount: sanitized.cashAmount,
        paymentStatus:
          sanitized.contributionType === 'Cash for drinks & service'
            ? sanitized.paymentStatus ?? 'pending'
            : '',
        paymentMode:
          sanitized.contributionType === 'Cash for drinks & service'
            ? sanitized.paymentMode ?? 'Cash'
            : '',
        notes: updatedContribution.notes,
        updatedAt: nowServer,
      });

      if (contactSnap.exists()) {
        tx.update(contactRef, {
          phoneHash,
          whatsappNumber: normalizedPhone.slice(0, 40),
          updatedAt: nowServer,
        });
      } else {
        tx.set(contactRef, {
          authorUid: clientId,
          phoneHash,
          whatsappNumber: normalizedPhone.slice(0, 40),
          createdAt: nowServer,
          updatedAt: nowServer,
        });
      }
    });
  } catch (error) {
    if (error instanceof ContributionValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `${CONTRIBUTIONS_COLLECTION}/${id}`);
  }
}

export async function removeOwnContributionInFirestore(
  id: string,
  allContributions: Contribution[],
): Promise<void> {
  const remaining = allContributions.filter((entry) => entry.id !== id);
  const nextStats = computeMenuStats(remaining);
  const contribRef = doc(db, CONTRIBUTIONS_COLLECTION, id);
  const menuCapsRef = doc(db, META_COLLECTION, MENU_CAPS_DOC_ID);

  try {
    await runTransaction(db, async (tx) => {
      const capsSnap = await tx.get(menuCapsRef);
      const existingSeeded = capsSnap.exists() && capsSnap.data().seeded === true;
      const nowServer = serverTimestamp();

      tx.update(contribRef, {
        visibility: 'removed',
        updatedAt: nowServer,
      });

      tx.set(menuCapsRef, {
        riceVarieties: nextStats.claimedRiceVarieties.slice(0, RICE_MAX_VARIETIES),
        soupVarieties: nextStats.claimedSoupVarieties.slice(0, SOUP_MAX_VARIETIES),
        visibility: 'public',
        seeded: existingSeeded,
        updatedAt: nowServer,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${CONTRIBUTIONS_COLLECTION}/${id}`);
  }
}

export async function adminDeleteContributionInFirestore(
  id: string,
  allContributions: Contribution[],
  adminKeyHash: string,
): Promise<void> {
  const remaining = allContributions.filter((entry) => entry.id !== id);
  const nextStats = computeMenuStats(remaining);

  const contribRef = doc(db, CONTRIBUTIONS_COLLECTION, id);
  const contactRef = doc(db, CONTRIBUTIONS_COLLECTION, id, 'private', 'contact');
  const menuCapsRef = doc(db, META_COLLECTION, MENU_CAPS_DOC_ID);

  try {
    await runTransaction(db, async (tx) => {
      const capsSnap = await tx.get(menuCapsRef);
      const existingSeeded = capsSnap.exists() && capsSnap.data().seeded === true;
      const contactSnap = await tx.get(contactRef);

      if (contactSnap.exists()) {
        tx.delete(contactRef);
      }
      tx.delete(contribRef);

      tx.set(menuCapsRef, {
        riceVarieties: nextStats.claimedRiceVarieties.slice(0, RICE_MAX_VARIETIES),
        soupVarieties: nextStats.claimedSoupVarieties.slice(0, SOUP_MAX_VARIETIES),
        visibility: 'public',
        seeded: existingSeeded,
        updatedAt: serverTimestamp(),
      });

      stampAdminActionInTransaction(tx, adminKeyHash);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CONTRIBUTIONS_COLLECTION}/${id}`);
  }
}

export async function updateContributionPaymentInFirestore(
  id: string,
  paymentStatus: PaymentStatus,
  paymentMode: PaymentMode,
  adminKeyHash: string,
): Promise<void> {
  const path = `${CONTRIBUTIONS_COLLECTION}/${id}`;
  try {
    await runTransaction(db, async (tx) => {
      tx.update(doc(db, CONTRIBUTIONS_COLLECTION, id), {
        paymentStatus,
        paymentMode,
        updatedAt: serverTimestamp(),
      });
      stampAdminActionInTransaction(tx, adminKeyHash);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
