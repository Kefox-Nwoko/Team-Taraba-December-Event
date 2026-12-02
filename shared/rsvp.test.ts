import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRsvpStats,
  formatRsvpWhatsAppList,
  rsvpDocIdForUser,
  validateRsvpInput,
  type RsvpEntry,
} from './rsvp.ts';

test('rsvpDocIdForUser generates valid Firestore document IDs', () => {
  const id = rsvpDocIdForUser('abc-123_XYZ');
  assert.equal(id, 'rsvp-abc-123_XYZ');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(rsvpDocIdForUser('a'.repeat(200)).length <= 128);
});

test('validateRsvpInput enforces required fields, school, graduation class, and length caps', () => {
  const missingFields = validateRsvpInput({ fullName: '  ', attendingStatus: 'coming' });
  assert.equal(missingFields.valid, false);
  assert.ok(missingFields.errors.includes('fullNameRequired'));
  assert.ok(missingFields.errors.includes('schoolRequired'));
  assert.ok(missingFields.errors.includes('graduationClassRequired'));

  const badSchoolAndYear = validateRsvpInput({
    fullName: 'Tunde',
    school: 'Some Unknown School',
    graduationClass: '2040',
    attendingStatus: 'coming',
  });
  assert.equal(badSchoolAndYear.valid, false);
  assert.ok(badSchoolAndYear.errors.includes('schoolInvalid'));
  assert.ok(badSchoolAndYear.errors.includes('graduationClassInvalid'));

  const badStatus = validateRsvpInput({
    fullName: 'Tunde',
    school: 'FGC Wukari',
    graduationClass: '2003',
    attendingStatus: 'maybe',
  });
  assert.equal(badStatus.valid, false);
  assert.ok(badStatus.errors.includes('invalidRsvpStatus'));

  const longNotes = validateRsvpInput({
    fullName: 'Tunde',
    school: 'FGC Wukari',
    graduationClass: '2003',
    attendingStatus: 'not_coming',
    notes: 'x'.repeat(301),
  });
  assert.equal(longNotes.valid, false);
  assert.ok(longNotes.errors.includes('rsvpNotesTooLong'));

  const valid = validateRsvpInput({
    fullName: '  Adaora Obi  ',
    school: "Queen's College, Yaba, Lagos",
    graduationClass: '2006',
    attendingStatus: 'coming',
    notes: '  Coming with a friend  ',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.sanitized, {
    fullName: 'Adaora Obi',
    school: "Queen's College, Yaba, Lagos",
    graduationClass: '2006',
    attendingStatus: 'coming',
    notes: 'Coming with a friend',
  });
});

test('computeRsvpStats and formatRsvpWhatsAppList accurately tally coming and not coming guests', () => {
  const list: RsvpEntry[] = [
    {
      id: 'r1',
      fullName: 'Tunde Adeyemi',
      school: "King's College, Lagos",
      graduationClass: '2002',
      attendingStatus: 'coming',
      notes: 'Arriving by 12:30 PM',
      createdAtMs: 1700000000000,
    },
    {
      id: 'r2',
      fullName: 'Ngozi Eze',
      school: 'FGGC Onitsha',
      graduationClass: '2005',
      attendingStatus: 'coming',
      notes: '',
      createdAtMs: 1700000001000,
    },
    {
      id: 'r3',
      fullName: 'Chidi Nnadi',
      school: 'FGC Enugu',
      graduationClass: '1999',
      attendingStatus: 'not_coming',
      notes: 'Travelling that weekend',
      createdAtMs: 1700000002000,
    },
  ];

  const stats = computeRsvpStats(list);
  assert.deepEqual(stats, { comingCount: 2, notComingCount: 1, totalCount: 3 });

  const text = formatRsvpWhatsAppList(list, {
    title: 'TEAM TARABA RSVP LIST',
    eventDate: 'Sunday 6th Dec 2026',
    eventVenue: 'Monsayegh Restaurant & Bar',
    comingHeader: 'Coming',
    notComingHeader: 'Not Coming',
    noneYet: 'None yet',
  });

  assert.match(text, /\*Date:\* Sunday 6th Dec 2026/);
  assert.match(text, /\*COMING \(2\):\*/);
  assert.match(text, /1\. \*Tunde Adeyemi\* _\(Arriving by 12:30 PM\)_/);
  assert.match(text, /2\. \*Ngozi Eze\*/);
  assert.match(text, /\*NOT COMING \(1\):\*/);
  assert.match(text, /1\. Chidi Nnadi _\(Travelling that weekend\)_/);
});
