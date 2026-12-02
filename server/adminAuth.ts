import crypto from 'node:crypto';

export interface StoredAdminAuth {
  salt: string;
  scryptHash: string;
  createdAtMs: number;
}

export interface AdminTokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function validatePasscodeStrength(passcode: unknown): string | null {
  if (typeof passcode !== 'string') return null;
  const trimmed = passcode.trim();
  if (trimmed.length < 6 || trimmed.length > 128) {
    return null;
  }
  return trimmed;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPasscodeScrypt(passcode: string, salt?: string): { salt: string; scryptHash: string } {
  const resolvedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, resolvedSalt, 64).toString('hex');
  return { salt: resolvedSalt, scryptHash: derived };
}

export function verifyPasscodeScrypt(passcode: string, stored: StoredAdminAuth): boolean {
  if (!stored.salt || !stored.scryptHash) return false;
  try {
    const expectedBuf = Buffer.from(stored.scryptHash, 'hex');
    const actualBuf = crypto.scryptSync(passcode, stored.salt, 64);
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

export function deriveAdminKeyHash(passcode: string): string {
  return crypto
    .createHash('sha256')
    .update(`${passcode}:taraba-admin-write-v1`, 'utf8')
    .digest('hex');
}

export function signAdminToken(secret: string, nowMs = Date.now()): string {
  const payload: AdminTokenPayload = {
    role: 'admin',
    iat: nowMs,
    exp: nowMs + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token: unknown, secret: string, nowMs = Date.now()): boolean {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return false;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeEqualStrings(signature, expectedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<AdminTokenPayload>;
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > nowMs
    );
  } catch {
    return false;
  }
}
