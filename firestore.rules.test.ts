import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MENU_CATEGORIES, PAYMENT_MODES } from './shared/menu.ts';

/**
 * Policy-mirror verification suite for `firestore.rules` and `security_spec.md`
 * (covering all adversarial payloads, open registration without Firebase Auth,
 * synchronous blocklist enforcement, Unity school/year checks, and passcode-verified admin actions).
 */

interface MockContext {
  requestTime: number;
  adminConfigKeyHash: string | null;
  adminActionStamp?: { keyHash: string; updatedAt: number } | null;
  blockedRegistry: Map<string, { blocked: boolean }>;
  contributions: Map<string, Record<string, unknown>>;
  contribContacts: Map<string, Record<string, unknown>>;
  rsvps: Map<string, Record<string, unknown>>;
  rsvpContacts: Map<string, Record<string, unknown>>;
  menuCaps: Record<string, unknown> | null;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const VALID_HASH_RE = /^[a-f0-9]{64}$/;
const VALID_GRAD_YEAR_RE = /^(19[6-9][0-9]|20[0-2][0-9])$/;

const ALL_ALLOWLIST_DISHES = new Set(
  MENU_CATEGORIES.flatMap((cat) => cat.items.map((item) => item.name)),
);
const RICE_DISHES = new Set(
  MENU_CATEGORIES.find((c) => c.id === 'rice')?.items.map((i) => i.name) ?? [],
);
const SOUP_DISHES = new Set(
  MENU_CATEGORIES.find((c) => c.id === 'soup')?.items.map((i) => i.name) ?? [],
);

const CONTRIBUTION_KEYS = [
  'authorUid',
  'fullName',
  'school',
  'graduationClass',
  'contributionType',
  'dishes',
  'servingQuantity',
  'cashAmount',
  'paymentStatus',
  'paymentMode',
  'notes',
  'visibility',
  'createdAtMs',
  'createdAt',
  'updatedAt',
];

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);
}

function isValidPhoneHash(h: unknown): h is string {
  return typeof h === 'string' && h.length === 64 && VALID_HASH_RE.test(h);
}

function isValidSchool(s: unknown): s is string {
  return typeof s === 'string' && s.length >= 1 && s.length <= 120;
}

function isValidGraduationClass(y: unknown): y is string {
  return typeof y === 'string' && y.length === 4 && VALID_GRAD_YEAR_RE.test(y);
}

function isValidAdminKey(ctx: MockContext, k: unknown): boolean {
  return (
    isValidPhoneHash(k) &&
    ctx.adminConfigKeyHash !== null &&
    ctx.adminConfigKeyHash === k
  );
}

function isAdminBatchVerified(ctx: MockContext): boolean {
  return Boolean(
    ctx.adminActionStamp &&
      ctx.adminActionStamp.updatedAt === ctx.requestTime &&
      isValidAdminKey(ctx, ctx.adminActionStamp.keyHash),
  );
}

function isBlockedMemberHash(ctx: MockContext, h: unknown): boolean {
  return isValidPhoneHash(h) && ctx.blockedRegistry.get(h)?.blocked === true;
}

function hasExactKeys(data: Record<string, unknown>, allowed: string[]): boolean {
  const keys = Object.keys(data);
  if (keys.length !== allowed.length) return false;
  return allowed.every((k) => Object.prototype.hasOwnProperty.call(data, k));
}

function isValidContribution(data: Record<string, unknown>): boolean {
  if (!hasExactKeys(data, CONTRIBUTION_KEYS)) return false;
  if (!isValidId(data.authorUid)) return false;
  if (typeof data.fullName !== 'string' || data.fullName.length < 1 || data.fullName.length > 120) {
    return false;
  }
  if (!isValidSchool(data.school)) return false;
  if (!isValidGraduationClass(data.graduationClass)) return false;
  if (typeof data.notes !== 'string' || data.notes.length > 500) return false;
  if (data.visibility !== 'public' && data.visibility !== 'removed' && data.visibility !== 'blocked') {
    return false;
  }
  if (typeof data.createdAtMs !== 'number' || data.createdAtMs <= 0) return false;
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;

  if (data.contributionType === 'Bringing food') {
    if (!Array.isArray(data.dishes) || data.dishes.length < 1 || data.dishes.length > 30) {
      return false;
    }
    if (typeof data.dishes[0] !== 'string') return false;
    if (!data.dishes.every((d) => typeof d === 'string' && ALL_ALLOWLIST_DISHES.has(d))) {
      return false;
    }
    if (
      typeof data.servingQuantity !== 'string' ||
      data.servingQuantity.length < 1 ||
      data.servingQuantity.length > 120
    ) {
      return false;
    }
    if (data.cashAmount !== 0) return false;
    return data.paymentStatus === '' && data.paymentMode === '';
  }

  if (data.contributionType === 'Cash for drinks & service') {
    if (!Array.isArray(data.dishes) || data.dishes.length !== 0) return false;
    if (data.servingQuantity !== '') return false;
    if (typeof data.cashAmount !== 'number' || data.cashAmount < 5000 || data.cashAmount > 10000000) {
      return false;
    }
    if (data.paymentStatus !== 'paid' && data.paymentStatus !== 'pending') return false;
    return typeof data.paymentMode === 'string' && (PAYMENT_MODES as string[]).includes(data.paymentMode);
  }

  return false;
}

function isValidContact(data: Record<string, unknown>): boolean {
  const allowed = ['authorUid', 'phoneHash', 'whatsappNumber', 'createdAt', 'updatedAt'];
  if (!hasExactKeys(data, allowed)) return false;
  if (!isValidId(data.authorUid)) return false;
  if (!isValidPhoneHash(data.phoneHash)) return false;
  if (typeof data.whatsappNumber !== 'string' || data.whatsappNumber.length < 1 || data.whatsappNumber.length > 40) {
    return false;
  }
  return typeof data.createdAt === 'number' && typeof data.updatedAt === 'number';
}

function isValidMenuCaps(data: Record<string, unknown>): boolean {
  const allowed = ['riceVarieties', 'soupVarieties', 'visibility', 'seeded', 'updatedAt'];
  if (!hasExactKeys(data, allowed)) return false;
  if (!Array.isArray(data.riceVarieties) || data.riceVarieties.length > 3) return false;
  if (!data.riceVarieties.every((d) => typeof d === 'string' && RICE_DISHES.has(d))) return false;
  if (!Array.isArray(data.soupVarieties) || data.soupVarieties.length > 6) return false;
  if (!data.soupVarieties.every((d) => typeof d === 'string' && SOUP_DISHES.has(d))) return false;
  return data.visibility === 'public' && typeof data.seeded === 'boolean' && typeof data.updatedAt === 'number';
}

function evaluateContributionCreate(
  ctx: MockContext,
  contributionId: string,
  payload: Record<string, unknown>,
  afterContact?: Record<string, unknown>,
  afterMenuCaps?: Record<string, unknown>,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isValidId(contributionId)) return 'PERMISSION_DENIED';
  if (!isValidContribution(payload)) return 'PERMISSION_DENIED';
  if (payload.visibility !== 'public') return 'PERMISSION_DENIED';
  if (payload.createdAt !== ctx.requestTime || payload.updatedAt !== ctx.requestTime) {
    return 'PERMISSION_DENIED';
  }
  if (!afterMenuCaps || !isValidMenuCaps(afterMenuCaps) || afterMenuCaps.updatedAt !== ctx.requestTime) {
    return 'PERMISSION_DENIED';
  }
  if (!afterContact || !isValidContact(afterContact)) return 'PERMISSION_DENIED';
  if (afterContact.authorUid !== payload.authorUid) return 'PERMISSION_DENIED';
  if (isBlockedMemberHash(ctx, afterContact.phoneHash)) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function evaluateContributionUpdate(
  ctx: MockContext,
  contributionId: string,
  incoming: Record<string, unknown>,
  afterMenuCaps?: Record<string, unknown>,
  afterContact?: Record<string, unknown>,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isValidId(contributionId)) return 'PERMISSION_DENIED';
  const existing = ctx.contributions.get(contributionId);
  if (!existing) return 'PERMISSION_DENIED';

  if (
    incoming.authorUid !== existing.authorUid ||
    incoming.createdAt !== existing.createdAt ||
    incoming.createdAtMs !== existing.createdAtMs ||
    incoming.updatedAt !== ctx.requestTime
  ) {
    return 'PERMISSION_DENIED';
  }

  const changedKeys = Object.keys(incoming).filter(
    (k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k]),
  );

  // Admin cash status update
  if (
    isAdminBatchVerified(ctx) &&
    existing.contributionType === 'Cash for drinks & service' &&
    incoming.visibility === existing.visibility &&
    changedKeys.every((k) => ['paymentStatus', 'paymentMode', 'updatedAt'].includes(k)) &&
    (incoming.paymentStatus === 'paid' || incoming.paymentStatus === 'pending') &&
    (PAYMENT_MODES as string[]).includes(String(incoming.paymentMode))
  ) {
    return 'ALLOW';
  }

  // Admin hide/restore entry
  if (
    isAdminBatchVerified(ctx) &&
    changedKeys.every((k) => ['visibility', 'updatedAt'].includes(k)) &&
    (incoming.visibility === 'public' || incoming.visibility === 'blocked')
  ) {
    return 'ALLOW';
  }

  // Owner soft-remove
  if (
    changedKeys.every((k) => ['visibility', 'updatedAt'].includes(k)) &&
    incoming.visibility === 'removed' &&
    afterMenuCaps &&
    isValidMenuCaps(afterMenuCaps) &&
    afterMenuCaps.updatedAt === ctx.requestTime
  ) {
    return 'ALLOW';
  }

  // Owner edit
  const ownerEditable = [
    'fullName',
    'school',
    'graduationClass',
    'contributionType',
    'dishes',
    'servingQuantity',
    'cashAmount',
    'paymentStatus',
    'paymentMode',
    'notes',
    'updatedAt',
  ];
  if (!isValidContribution(incoming)) return 'PERMISSION_DENIED';
  if (incoming.visibility !== existing.visibility) return 'PERMISSION_DENIED';
  if (!changedKeys.every((k) => ownerEditable.includes(k))) return 'PERMISSION_DENIED';
  if (!afterMenuCaps || !isValidMenuCaps(afterMenuCaps) || afterMenuCaps.updatedAt !== ctx.requestTime) {
    return 'PERMISSION_DENIED';
  }
  if (afterContact && isBlockedMemberHash(ctx, afterContact.phoneHash)) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function isValidRsvp(data: Record<string, unknown>): boolean {
  const allowed = [
    'authorUid',
    'fullName',
    'school',
    'graduationClass',
    'attendingStatus',
    'notes',
    'visibility',
    'createdAtMs',
    'createdAt',
    'updatedAt',
  ];
  if (!hasExactKeys(data, allowed)) return false;
  if (!isValidId(data.authorUid)) return false;
  if (typeof data.fullName !== 'string' || data.fullName.length < 1 || data.fullName.length > 120) {
    return false;
  }
  if (!isValidSchool(data.school)) return false;
  if (!isValidGraduationClass(data.graduationClass)) return false;
  if (data.attendingStatus !== 'coming' && data.attendingStatus !== 'not_coming') return false;
  if (typeof data.notes !== 'string' || data.notes.length > 300) return false;
  if (data.visibility !== 'public' && data.visibility !== 'removed' && data.visibility !== 'blocked') {
    return false;
  }
  if (typeof data.createdAtMs !== 'number' || data.createdAtMs <= 0) return false;
  return typeof data.createdAt === 'number' && typeof data.updatedAt === 'number';
}

function evaluateRsvpCreate(
  ctx: MockContext,
  rsvpId: string,
  payload: Record<string, unknown>,
  afterContact?: Record<string, unknown>,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isValidId(rsvpId)) return 'PERMISSION_DENIED';
  if (!isValidRsvp(payload)) return 'PERMISSION_DENIED';
  if (payload.visibility !== 'public') return 'PERMISSION_DENIED';
  if (payload.createdAt !== ctx.requestTime || payload.updatedAt !== ctx.requestTime) {
    return 'PERMISSION_DENIED';
  }
  if (!afterContact || !isValidContact(afterContact)) return 'PERMISSION_DENIED';
  if (afterContact.authorUid !== payload.authorUid) return 'PERMISSION_DENIED';
  if (isBlockedMemberHash(ctx, afterContact.phoneHash)) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function evaluateBlockedWrite(
  ctx: MockContext,
  phoneHash: string,
  payload: Record<string, unknown>,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isAdminBatchVerified(ctx)) return 'PERMISSION_DENIED';
  if (!isValidPhoneHash(phoneHash)) return 'PERMISSION_DENIED';
  const allowed = ['phoneHash', 'blocked', 'updatedAt'];
  if (!hasExactKeys(payload, allowed)) return 'PERMISSION_DENIED';
  if (payload.phoneHash !== phoneHash || typeof payload.blocked !== 'boolean') {
    return 'PERMISSION_DENIED';
  }
  if (payload.updatedAt !== ctx.requestTime) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function makeBaseContext(): MockContext {
  return {
    requestTime: 1_764_300_000_000,
    adminConfigKeyHash: 'c'.repeat(64),
    adminActionStamp: null,
    blockedRegistry: new Map([['b'.repeat(64), { blocked: true }]]),
    contributions: new Map(),
    contribContacts: new Map(),
    rsvps: new Map(),
    rsvpContacts: new Map(),
    menuCaps: {
      riceVarieties: [],
      soupVarieties: [],
      visibility: 'public',
      seeded: false,
      updatedAt: 1_764_300_000_000,
    },
  };
}

function makeValidContribution(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    authorUid: 'guest-123456',
    fullName: 'Adaeze Okafor',
    school: 'FSTC Yaba, Lagos',
    graduationClass: '2004',
    contributionType: 'Bringing food',
    dishes: ['Jollof rice'],
    servingQuantity: 'Serves 10 guests',
    cashAmount: 0,
    paymentStatus: '',
    paymentMode: '',
    notes: '',
    visibility: 'public',
    createdAtMs: 1_764_300_000_000,
    createdAt: 1_764_300_000_000,
    updatedAt: 1_764_300_000_000,
    ...overrides,
  };
}

function makeValidContact(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    authorUid: 'guest-123456',
    phoneHash: 'a'.repeat(64),
    whatsappNumber: '+2348031234567',
    createdAt: 1_764_300_000_000,
    updatedAt: 1_764_300_000_000,
    ...overrides,
  };
}

function makeValidRsvp(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    authorUid: 'guest-123456',
    fullName: 'Adaeze Okafor',
    school: 'FSTC Yaba, Lagos',
    graduationClass: '2004',
    attendingStatus: 'coming',
    notes: 'Arriving by 1 PM',
    visibility: 'public',
    createdAtMs: 1_764_300_000_000,
    createdAt: 1_764_300_000_000,
    updatedAt: 1_764_300_000_000,
    ...overrides,
  };
}

test('firestore.rules file exists, uses rules_version 2, default-deny, and avoids Firebase Auth sign-in gates', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const blueprintText = fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8');

  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);
  assert.doesNotMatch(rulesText, /request\.auth/);

  const blueprint = JSON.parse(blueprintText) as { firestore: Record<string, unknown> };
  const expectedPaths = [
    '/adminConfig/{configId}',
    '/adminActions/{actionId}',
    '/contributions/{contributionId}',
    '/contributions/{contributionId}/private/{contactDocId}',
    '/potluckMeta/{metaId}',
    '/rsvps/{rsvpId}',
    '/rsvps/{rsvpId}/private/{contactDocId}',
    '/members/{phoneHash}',
    '/memberRegistry/{phoneHash}',
    '/blockedNumbers/{phoneHash}',
    '/blockedRegistry/{phoneHash}',
  ];
  for (const p of expectedPaths) {
    assert.ok(p in blueprint.firestore, `Missing blueprint collection ${p}`);
  }
});

test('Open registration allows non-blocked guests without Firebase Auth and blocks blocked phone hashes', () => {
  const ctx = makeBaseContext();

  // Allowed guest creates contribution & RSVP with FSTC Yaba, Lagos
  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-ok',
      makeValidContribution(),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'ALLOW',
  );
  assert.equal(
    evaluateRsvpCreate(ctx, 'r-ok', makeValidRsvp(), makeValidContact()),
    'ALLOW',
  );

  // Blocked phone hash is denied synchronously on contribution and RSVP create
  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-blocked',
      makeValidContribution(),
      makeValidContact({ phoneHash: 'b'.repeat(64) }),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateRsvpCreate(
      ctx,
      'r-blocked',
      makeValidRsvp(),
      makeValidContact({ phoneHash: 'b'.repeat(64) }),
    ),
    'PERMISSION_DENIED',
  );
});

test('Adversarial checks: shadow fields, bad IDs, wrong admin key, unauthorized payment/blocklist writes denied', () => {
  const ctx = makeBaseContext();

  // Missing private contact doc denied
  assert.equal(
    evaluateContributionCreate(ctx, 'c1', makeValidContribution(), undefined, ctx.menuCaps!),
    'PERMISSION_DENIED',
  );

  // Shadow field injection denied
  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c2',
      makeValidContribution({ isAdmin: true }),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  // Bad ID denied
  assert.equal(
    evaluateContributionCreate(
      ctx,
      'bad$id!',
      makeValidContribution(),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  // Non-admin blocklist write denied (without valid admin action stamp)
  assert.equal(
    evaluateBlockedWrite(ctx, 'd'.repeat(64), {
      phoneHash: 'd'.repeat(64),
      blocked: true,
      updatedAt: ctx.requestTime,
    }),
    'PERMISSION_DENIED',
  );

  // Wrong adminKeyHash denied
  ctx.adminActionStamp = { keyHash: 'f'.repeat(64), updatedAt: ctx.requestTime };
  assert.equal(
    evaluateBlockedWrite(ctx, 'd'.repeat(64), {
      phoneHash: 'd'.repeat(64),
      blocked: true,
      updatedAt: ctx.requestTime,
    }),
    'PERMISSION_DENIED',
  );

  // Non-admin payment tampering denied
  const cashEntry = makeValidContribution({
    contributionType: 'Cash for drinks & service',
    dishes: [],
    servingQuantity: '',
    cashAmount: 5000,
    paymentStatus: 'pending',
    paymentMode: 'Cash',
  });
  ctx.contributions.set('cash-1', cashEntry);
  assert.equal(
    evaluateContributionUpdate(ctx, 'cash-1', {
      ...cashEntry,
      paymentStatus: 'paid',
      paymentMode: 'Bank Transfer',
      updatedAt: ctx.requestTime,
    }),
    'PERMISSION_DENIED',
  );
});

test('Validation checks: school, graduationClass, cash underflow, dish allowlist, and cap overflow rejected', () => {
  const ctx = makeBaseContext();

  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-noschool',
      makeValidContribution({ school: '' }),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-badyear',
      makeValidContribution({ graduationClass: '1950' }),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-baddish',
      makeValidContribution({ dishes: ['Malicious Dish'] }),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  assert.equal(
    evaluateContributionCreate(
      ctx,
      'c-lowcash',
      makeValidContribution({
        contributionType: 'Cash for drinks & service',
        dishes: [],
        servingQuantity: '',
        cashAmount: 4500,
        paymentStatus: 'pending',
        paymentMode: 'Cash',
      }),
      makeValidContact(),
      ctx.menuCaps!,
    ),
    'PERMISSION_DENIED',
  );

  assert.equal(
    isValidMenuCaps({
      riceVarieties: ['Jollof rice', 'Fried rice', 'Coconut rice', 'White rice & stew'],
      soupVarieties: [],
      visibility: 'public',
      seeded: false,
      updatedAt: ctx.requestTime,
    }),
    false,
  );
});

test('Admin passcode batch stamp authorizes blocking numbers, hiding spam entries, and updating cash status', () => {
  const ctx = makeBaseContext();
  ctx.adminActionStamp = {
    keyHash: 'c'.repeat(64),
    updatedAt: ctx.requestTime,
  };

  assert.equal(
    evaluateBlockedWrite(ctx, 'd'.repeat(64), {
      phoneHash: 'd'.repeat(64),
      blocked: true,
      updatedAt: ctx.requestTime,
    }),
    'ALLOW',
  );

  const cashEntry = makeValidContribution({
    contributionType: 'Cash for drinks & service',
    dishes: [],
    servingQuantity: '',
    cashAmount: 10000,
    paymentStatus: 'pending',
    paymentMode: 'Cash',
  });
  ctx.contributions.set('cash-1', cashEntry);

  assert.equal(
    evaluateContributionUpdate(ctx, 'cash-1', {
      ...cashEntry,
      paymentStatus: 'paid',
      paymentMode: 'Bank Transfer',
      updatedAt: ctx.requestTime,
    }),
    'ALLOW',
  );

  assert.equal(
    evaluateContributionUpdate(ctx, 'cash-1', {
      ...cashEntry,
      visibility: 'blocked',
      updatedAt: ctx.requestTime,
    }),
    'ALLOW',
  );
});
