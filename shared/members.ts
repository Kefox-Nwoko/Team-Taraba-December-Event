export interface ExtractedMember {
  phoneNumber: string;
  displayName: string;
}

export interface GroupMember extends ExtractedMember {
  phoneHash: string;
  active: boolean;
  source: 'extracted' | 'manual';
  createdAtMs: number;
}

export interface BlockedNumber {
  phoneHash: string;
  phoneNumber: string;
  displayName: string;
  reason: string;
  blockedByUid: string;
  createdAtMs: number;
}

const DEFAULT_COUNTRY_CODE = '234';
const BIDI_AND_INVISIBLE_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

/**
 * Normalizes a WhatsApp / mobile phone number into E.164 format (e.g. +2348034128890).
 * Defaults local Nigerian numbers (080..., 234..., +234 (0)...) to +234 while preserving
 * valid international numbers starting with + or 00.
 */
export function normalizePhoneNumber(raw: string): string | null {
  if (typeof raw !== 'string') return null;

  const cleaned = raw.replace(BIDI_AND_INVISIBLE_RE, '').trim();
  if (!cleaned) return null;

  // Handle "+234 (0) 803..." pattern common in Nigeria
  const collapsedParenZero = cleaned.replace(/^(\+\d{1,3})\s*\(0\)\s*/, '$1');
  const hasPlus = collapsedParenZero.startsWith('+');
  const digitsOnly = collapsedParenZero.replace(/\D/g, '');

  if (!digitsOnly) return null;

  let e164Digits = '';
  if (hasPlus) {
    // Reject "+0..."
    if (digitsOnly.startsWith('0')) return null;
    // Also handle "+2340803..." where someone kept the leading 0 after +234
    if (digitsOnly.startsWith('2340') && digitsOnly.length === 14) {
      e164Digits = `234${digitsOnly.slice(4)}`;
    } else {
      e164Digits = digitsOnly;
    }
  } else if (digitsOnly.startsWith('00')) {
    e164Digits = digitsOnly.slice(2);
  } else if (digitsOnly.startsWith('0') && digitsOnly.length === 11) {
    e164Digits = `${DEFAULT_COUNTRY_CODE}${digitsOnly.slice(1)}`;
  } else if (digitsOnly.startsWith('2340') && digitsOnly.length === 14) {
    e164Digits = `234${digitsOnly.slice(4)}`;
  } else if (digitsOnly.startsWith('234') && digitsOnly.length === 13) {
    e164Digits = digitsOnly;
  } else if (/^[789][01]\d{8}$/.test(digitsOnly)) {
    // 10-digit Nigerian mobile number missing leading 0 (e.g. 8034128890)
    e164Digits = `${DEFAULT_COUNTRY_CODE}${digitsOnly}`;
  } else if (digitsOnly.length >= 10 && digitsOnly.length <= 15 && !digitsOnly.startsWith('0')) {
    e164Digits = digitsOnly;
  } else {
    return null;
  }

  if (e164Digits.length < 8 || e164Digits.length > 15) {
    return null;
  }

  return `+${e164Digits}`;
}

export function maskPhoneNumber(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, '');
  if (digits.length <= 4) return normalizedPhone;
  const prefix = normalizedPhone.startsWith('+234')
    ? '+234'
    : `+${digits.slice(0, Math.min(3, digits.length - 4))}`;
  const tail = digits.slice(-4);
  return `${prefix} •••• ${tail}`;
}

/**
 * Pure TypeScript SHA-256 fallback for environments without Web Crypto subtle.
 */
function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

  const W = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export async function hashPhoneNumber(normalizedPhone: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const data = new TextEncoder().encode(normalizedPhone);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256HexSync(normalizedPhone);
}

const PHONE_CANDIDATE_RE =
  /(?:\+?\d[\d\s().-]{6,18}\d)/g;

const WHATSAPP_TIMESTAMP_PREFIX_RE =
  /^(?:\[\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\]|\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\s*-\s*)/;

function cleanMemberName(rawName: string): string {
  const cleaned = rawName
    .replace(BIDI_AND_INVISIBLE_RE, '')
    .replace(/^[\s~,:;\-|•*]+|[\s,:;\-|•*]+$/g, '')
    .trim();
  if (!cleaned || /^\d+$/.test(cleaned)) return '';
  return cleaned.slice(0, 120);
}

/**
 * Extracts unique Team Taraba group members and normalized WhatsApp phone numbers
 * from WhatsApp chat exports (.txt), contact CSVs, or pasted phone/member lists.
 */
export function extractMembersFromText(rawText: string): ExtractedMember[] {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];

  const memberMap = new Map<string, ExtractedMember>();
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const lineWithoutBidi = rawLine.replace(BIDI_AND_INVISIBLE_RE, '').trim();
    if (!lineWithoutBidi) continue;

    // Strip leading WhatsApp chat export timestamp so dates/times aren't matched
    const strippedLine = lineWithoutBidi.replace(WHATSAPP_TIMESTAMP_PREFIX_RE, '').trim();
    if (!strippedLine) continue;

    // If it's a WhatsApp message line ("+234 803...: message text"), focus on sender + join/add text
    const senderSplit = strippedLine.match(/^([^:]{2,80}):\s/);
    const searchSegment = senderSplit ? senderSplit[1] : strippedLine;

    const matches = Array.from(searchSegment.matchAll(PHONE_CANDIDATE_RE));
    const fallbackMatches =
      matches.length > 0 ? matches : Array.from(strippedLine.matchAll(PHONE_CANDIDATE_RE));

    if (fallbackMatches.length === 0) continue;

    // If a line has multiple comma/semicolon-separated numbers without names, extract all of them
    if (fallbackMatches.length > 1) {
      for (const match of fallbackMatches) {
        const normalized = normalizePhoneNumber(match[0]);
        if (!normalized) continue;
        if (!memberMap.has(normalized)) {
          memberMap.set(normalized, {
            phoneNumber: normalized,
            displayName: '',
          });
        }
      }
      continue;
    }

    const match = fallbackMatches[0];
    const normalized = normalizePhoneNumber(match[0]);
    if (!normalized) continue;

    const candidateText = matches.length > 0 ? searchSegment : strippedLine;
    const withoutPhone = candidateText
      .replace(match[0], '')
      .replace(/\b(?:joined|added|left|removed|created group|changed|using this group's invite link)\b/gi, '')
      .trim();
    const displayName = cleanMemberName(withoutPhone);

    const existing = memberMap.get(normalized);
    if (!existing) {
      memberMap.set(normalized, {
        phoneNumber: normalized,
        displayName,
      });
    } else if (!existing.displayName && displayName) {
      memberMap.set(normalized, {
        phoneNumber: normalized,
        displayName,
      });
    }
  }

  return Array.from(memberMap.values());
}
