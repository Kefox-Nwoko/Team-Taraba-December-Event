import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deriveAdminKeyHash,
  hashPasscodeScrypt,
  signAdminToken,
  timingSafeEqualStrings,
  validatePasscodeStrength,
  verifyAdminToken,
  verifyPasscodeScrypt,
} from './adminAuth.ts';

test('validatePasscodeStrength enforces 6..128 characters', () => {
  assert.equal(validatePasscodeStrength('12345'), null);
  assert.equal(validatePasscodeStrength('  12345  '), null);
  assert.equal(validatePasscodeStrength('taraba2026'), 'taraba2026');
  assert.equal(validatePasscodeStrength('x'.repeat(129)), null);
});

test('hashPasscodeScrypt and verifyPasscodeScrypt verify matching passcodes and reject wrong ones', () => {
  const { salt, scryptHash } = hashPasscodeScrypt('taraba-secret');
  const stored = { salt, scryptHash, createdAtMs: Date.now() };
  assert.equal(verifyPasscodeScrypt('taraba-secret', stored), true);
  assert.equal(verifyPasscodeScrypt('wrong-secret', stored), false);
});

test('deriveAdminKeyHash produces deterministic 64-char hex digest', () => {
  const h1 = deriveAdminKeyHash('taraba2026');
  const h2 = deriveAdminKeyHash('taraba2026');
  const h3 = deriveAdminKeyHash('other2026');
  assert.match(h1, /^[a-f0-9]{64}$/);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('signAdminToken and verifyAdminToken enforce HMAC signature and expiry', () => {
  const secret = 'test-signing-secret';
  const now = 1_700_000_000_000;
  const token = signAdminToken(secret, now);
  assert.equal(verifyAdminToken(token, secret, now + 1000), true);
  assert.equal(verifyAdminToken(token, 'wrong-secret', now + 1000), false);
  assert.equal(verifyAdminToken(`${token}tamper`, secret, now + 1000), false);
  assert.equal(verifyAdminToken(token, secret, now + 13 * 60 * 60 * 1000), false);
  assert.equal(timingSafeEqualStrings('abc', 'abc'), true);
  assert.equal(timingSafeEqualStrings('abc', 'abd'), false);
});
