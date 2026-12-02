import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractMembersFromText,
  hashPhoneNumber,
  maskPhoneNumber,
  normalizePhoneNumber,
} from './members.ts';

test('normalizePhoneNumber standardizes Nigerian and international WhatsApp numbers', () => {
  assert.equal(normalizePhoneNumber('0803 412 8890'), '+2348034128890');
  assert.equal(normalizePhoneNumber('+234 803 412 8890'), '+2348034128890');
  assert.equal(normalizePhoneNumber('+234 (0) 803-412-8890'), '+2348034128890');
  assert.equal(normalizePhoneNumber('2348034128890'), '+2348034128890');
  assert.equal(normalizePhoneNumber('8034128890'), '+2348034128890');
  assert.equal(normalizePhoneNumber('\u200e+234 812 553 0911\u200f'), '+2348125530911');
  assert.equal(normalizePhoneNumber('+44 7911 123456'), '+447911123456');
  assert.equal(normalizePhoneNumber('00447911123456'), '+447911123456');
  assert.equal(normalizePhoneNumber('12345'), null);
  assert.equal(normalizePhoneNumber('not a phone'), null);
});

test('extractMembersFromText parses WhatsApp exports, CSVs, and pasted lists with deduplication', () => {
  const sample = [
    '[11/28/2026, 14:22:05] \u200e+234 803 412 8890: I will bring Jollof rice!',
    '11/28/2026, 2:30 PM - \u200e+234 809 774 1204 joined using this group\'s invite link',
    'Musa Danjuma, 0812 553 0911',
    '08034128890 - Tunde Adeyemi',
    '+234 701 111 2222; +234 702 333 4444',
  ].join('\n');

  const extracted = extractMembersFromText(sample);
  assert.equal(extracted.length, 5);
  assert.deepEqual(
    extracted.map((m) => m.phoneNumber),
    [
      '+2348034128890',
      '+2348097741204',
      '+2348125530911',
      '+2347011112222',
      '+2347023334444',
    ],
  );
  assert.equal(extracted[0].displayName, 'Tunde Adeyemi');
  assert.equal(extracted[2].displayName, 'Musa Danjuma');
});

test('hashPhoneNumber returns deterministic 64-char SHA-256 hex and maskPhoneNumber hides middle digits', async () => {
  const hash1 = await hashPhoneNumber('+2348034128890');
  const hash2 = await hashPhoneNumber('+2348034128890');
  assert.equal(hash1, hash2);
  assert.match(hash1, /^[a-f0-9]{64}$/);
  assert.equal(maskPhoneNumber('+2348034128890'), '+234 •••• 8890');
});
