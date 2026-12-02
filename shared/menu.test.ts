import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADDITIONAL_CATEGORIES,
  POTLUCK_CATEGORIES,
  computeMenuStats,
  evaluateDishAvailability,
  validateContributionInput,
  formatWhatsAppSummary,
  type Contribution,
} from './menu.ts';

function makeFoodEntry(id: string, fullName: string, dishes: string[]): Contribution {
  return {
    id,
    fullName,
    school: 'FGC Wukari',
    graduationClass: '2004',
    whatsappNumber: '',
    contributionType: 'Bringing food',
    dishes,
    servingQuantity: 'Serves 10 guests',
    notes: '',
    createdAtMs: 1700000000000,
  };
}

test('computeMenuStats counts distinct Rice and Soup varieties and ignores open categories', () => {
  const list: Contribution[] = [
    makeFoodEntry('1', 'Ada', ['Jollof rice', 'Jollof rice', 'Pounded yam']),
    makeFoodEntry('2', 'Bola', ['Jollof rice', 'Egusi']),
    makeFoodEntry('3', 'Chidi', ['Oha (Ụha)', 'Fisherman soup', 'Chin-chin']),
    {
      id: '4',
      fullName: 'Damilola',
      school: "Queen's College, Yaba, Lagos",
      graduationClass: '2001',
      whatsappNumber: '',
      contributionType: 'Cash for drinks & service',
      dishes: [],
      servingQuantity: '',
      notes: 'Ice and drinks',
      createdAtMs: 1700000001000,
    },
  ];

  const stats = computeMenuStats(list);
  assert.equal(stats.riceCount, 1);
  assert.equal(stats.soupCount, 3);
  assert.equal(stats.riceFull, false);
  assert.equal(stats.soupFull, false);
  assert.equal(stats.foodCount, 3);
  assert.equal(stats.cashCount, 1);
  assert.equal(stats.totalCount, 4);
  assert.deepEqual(stats.dishClaimers['Jollof rice'], ['Ada', 'Bola']);
});

test('evaluateDishAvailability locks unclaimed varieties when category cap is reached or local selection fills slots', () => {
  const list: Contribution[] = [
    makeFoodEntry('1', 'Ada', ['Egusi', 'Bitterleaf']),
    makeFoodEntry('2', 'Bola', ['White soup', 'Jollof rice', 'Fried rice']),
  ];
  const stats = computeMenuStats(list);
  const selected = new Set<string>(['Oha (Ụha)', 'Native soup', 'Okro', 'Ogbono']);

  const groundnutAvail = evaluateDishAvailability('Groundnut soup', selected, stats);
  assert.equal(groundnutAvail.isDisabled, true);
  assert.equal(groundnutAvail.lockReason, 'soup_cap');
  assert.equal(evaluateDishAvailability('Owo / Banga', selected, stats).lockReason, 'soup_cap');
  assert.equal(evaluateDishAvailability('Fisherman soup', selected, stats).lockReason, 'soup_cap');
  assert.equal(evaluateDishAvailability('Atama', selected, stats).lockReason, 'soup_cap');
  assert.equal(evaluateDishAvailability('Ukazi/Afang soup', selected, stats).lockReason, 'soup_cap');

  const egusiAvail = evaluateDishAvailability('Egusi', selected, stats);
  assert.equal(egusiAvail.isDisabled, false);
  assert.equal(egusiAvail.isClaimedBySomeone, true);

  const moiMoiAvail = evaluateDishAvailability('Moi moi', selected, stats);
  assert.equal(moiMoiAvail.isDisabled, false);
  const akaraAvail = evaluateDishAvailability('Akara', selected, stats);
  assert.equal(akaraAvail.isDisabled, false);
  for (const item of ['Cake', 'Shawarma', 'Ice cream', 'Fish pie', 'Cashew nuts']) {
    assert.equal(evaluateDishAvailability(item, selected, stats).isDisabled, false);
  }

  const coconutAvail = evaluateDishAvailability('Coconut rice', selected, stats);
  assert.equal(coconutAvail.isDisabled, false);
  const selectedWithCoconut = new Set<string>(['Oha (Ụha)', 'Native soup', 'Coconut rice']);
  const whiteRiceAvail = evaluateDishAvailability('White rice & stew', selectedWithCoconut, stats);
  assert.equal(whiteRiceAvail.isDisabled, true);
  assert.equal(whiteRiceAvail.lockReason, 'rice_cap');
  const riceAndBeansAvail = evaluateDishAvailability('Rice and beans', selectedWithCoconut, stats);
  assert.equal(riceAndBeansAvail.isDisabled, true);
  assert.equal(riceAndBeansAvail.lockReason, 'rice_cap');
});

test('validateContributionInput enforces required fields including Unity school, graduation class, dish allowlist, and caps', () => {
  const stats = computeMenuStats([
    makeFoodEntry('1', 'Ada', ['White rice & stew', 'Jollof rice', 'Fried rice']),
    makeFoodEntry('2', 'Bola', [
      'Egusi',
      'Oha (Ụha)',
      'Bitterleaf',
      'White soup',
      'Native soup',
      'Groundnut soup',
    ]),
  ]);

  const emptyResult = validateContributionInput({ fullName: '   ', contributionType: 'Bringing food' }, stats);
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.includes('fullNameRequired'));
  assert.ok(emptyResult.errors.includes('schoolRequired'));
  assert.ok(emptyResult.errors.includes('graduationClassRequired'));
  assert.ok(emptyResult.errors.includes('dishesRequired'));
  assert.ok(emptyResult.errors.includes('servingQuantityRequired'));

  const badSchoolAndYear = validateContributionInput(
    {
      fullName: 'Kemi',
      school: 'Non-existent Academy',
      graduationClass: '1950',
      contributionType: 'Bringing food',
      dishes: ['Moi moi'],
      servingQuantity: '5 people',
    },
    stats,
  );
  assert.equal(badSchoolAndYear.valid, false);
  assert.ok(badSchoolAndYear.errors.includes('schoolInvalid'));
  assert.ok(badSchoolAndYear.errors.includes('graduationClassInvalid'));

  const unknownDish = validateContributionInput(
    {
      fullName: 'Kemi',
      school: "King's College, Lagos",
      graduationClass: '2005',
      contributionType: 'Bringing food',
      dishes: ['Pizza'],
      servingQuantity: '5 people',
    },
    stats,
  );
  assert.equal(unknownDish.valid, false);
  assert.ok(unknownDish.errors.includes('invalidDish'));

  const soupCapHit = validateContributionInput(
    {
      fullName: 'Kemi',
      school: 'FGGC Jalingo',
      graduationClass: '2005',
      contributionType: 'Bringing food',
      dishes: ['Fisherman soup'],
      servingQuantity: '8 people',
    },
    stats,
  );
  assert.equal(soupCapHit.valid, false);
  assert.ok(soupCapHit.errors.includes('soupCapExceeded'));

  const existingSoupOk = validateContributionInput(
    {
      fullName: 'Kemi',
      school: 'FGGC Jalingo',
      graduationClass: '2005',
      contributionType: 'Bringing food',
      dishes: ['Egusi'],
      servingQuantity: '8 people',
    },
    stats,
  );
  assert.equal(existingSoupOk.valid, true);
  assert.equal(existingSoupOk.sanitized?.school, 'FGGC Jalingo');
  assert.equal(existingSoupOk.sanitized?.graduationClass, '2005');

  assert.equal(POTLUCK_CATEGORIES.some((c) => c.id === 'snacks'), false);
  assert.deepEqual(
    ADDITIONAL_CATEGORIES.map((c) => c.id),
    ['snacks'],
  );

  const cashBad = validateContributionInput(
    {
      fullName: 'Sani',
      school: 'FSTC Jalingo',
      graduationClass: '2010',
      contributionType: 'Cash for drinks & service',
      cashAmount: 4999,
      paymentStatus: 'unknown',
      paymentMode: 'Crypto',
    },
    stats,
  );
  assert.equal(cashBad.valid, false);
  assert.ok(cashBad.errors.includes('cashAmountTooLow'));
  assert.ok(cashBad.errors.includes('invalidPaymentStatus'));
  assert.ok(cashBad.errors.includes('invalidPaymentMode'));

  const cashMissingAmount = validateContributionInput(
    {
      fullName: 'Sani',
      school: 'FSTC Jalingo',
      graduationClass: '2010',
      contributionType: 'Cash for drinks & service',
      paymentStatus: 'paid',
      paymentMode: 'Bank Transfer',
    },
    stats,
  );
  assert.equal(cashMissingAmount.valid, false);
  assert.ok(cashMissingAmount.errors.includes('cashAmountRequired'));

  const cashOk = validateContributionInput(
    {
      fullName: 'Sani',
      school: 'FSTC Jalingo',
      graduationClass: '2010',
      contributionType: 'Cash for drinks & service',
      cashAmount: 5000,
      paymentStatus: 'paid',
      paymentMode: 'Bank Transfer',
      notes: 'Supporting drinks',
    },
    stats,
  );
  assert.equal(cashOk.valid, true);
  assert.deepEqual(cashOk.sanitized?.dishes, []);
  assert.equal(cashOk.sanitized?.cashAmount, 5000);
  assert.equal(cashOk.sanitized?.paymentStatus, 'paid');
  assert.equal(cashOk.sanitized?.paymentMode, 'Bank Transfer');
});

test('formatWhatsAppSummary outputs structured roster text', () => {
  const list: Contribution[] = [
    makeFoodEntry('1', 'Tunde', ['Jollof rice']),
    {
      id: '2',
      fullName: 'Zainab',
      school: 'FGGC Bauchi',
      graduationClass: '2007',
      whatsappNumber: '',
      contributionType: 'Cash for drinks & service',
      dishes: [],
      servingQuantity: '',
      cashAmount: 10000,
      paymentStatus: 'paid',
      paymentMode: 'Bank Transfer',
      notes: 'Drinks & ice',
      createdAtMs: 1700000001000,
    },
  ];
  const stats = computeMenuStats(list);
  const text = formatWhatsAppSummary(list, stats, {
    title: 'TEAM TARABA THANKSGIVING',
    eventDate: 'Sunday 6th Dec 2026',
    eventVenue: 'Monsayegh Restaurant & Bar, Road 1, Plot 3, Presidential Estate, Port Harcourt',
    riceVarieties: 'Rice',
    soupVarieties: 'Soup',
    foodSection: 'FOOD',
    cashSection: 'CASH',
    noneYet: 'None',
  });

  assert.match(text, /\*TEAM TARABA THANKSGIVING\*/);
  assert.match(text, /\*Date:\* Sunday 6th Dec 2026/);
  assert.match(text, /\*Venue:\* Monsayegh Restaurant & Bar/);
  assert.match(text, /Rice: 1\/3 \| Soup: 0\/6/);
  assert.match(text, /1\. \*Tunde\* - Jollof rice \(Serves 10 guests\)/);
  assert.match(text, /1\. \*Zainab\* - ₦10,000 Paid via Bank Transfer _\(Drinks & ice\)_/);
});
