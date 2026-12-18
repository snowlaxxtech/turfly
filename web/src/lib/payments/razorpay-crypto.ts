import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const CIPHER_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const VERSION_PREFIX = 'v1';

function deriveKey(rawKey?: string): Buffer {
  const source =
    rawKey?.trim() ||
    process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.RAZORPAY_CLIENT_SECRET?.trim() ||
    '';

  if (!source) {
    throw new Error('RAZORPAY_TOKEN_ENCRYPTION_KEY is not configured');
  }

  // Accept 64-char hex (32 bytes) directly, otherwise derive a 32-byte key via SHA-256.
  if (/^[0-9a-fA-F]{64}$/.test(source)) {
    return Buffer.from(source, 'hex');
  }
  return createHash('sha256').update(source, 'utf8').digest();
}

export function encryptToken(plaintext: string, rawKey?: string): string {
  const key = deriveKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION_PREFIX}:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptToken(payload: string, rawKey?: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Invalid encrypted token format');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = deriveKey(rawKey);
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const data = Buffer.from(dataB64, 'base64url');
  const decipher = createDecipheriv(CIPHER_ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export const OAUTH_CONTEXT_COOKIE_NAME = 'bt_rzp_oauth_ctx';

export function getOAuthStateSecret(rawSecret?: string): string {
  const secret =
    rawSecret?.trim() ||
    process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.PAYMENT_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.RAZORPAY_CLIENT_SECRET?.trim() ||
    '';
  if (!secret) {
    throw new Error('RAZORPAY_TOKEN_ENCRYPTION_KEY is not configured');
  }
  return secret;
}

export interface OAuthStatePayload {
  venueId: string;
  userId: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export type OAuthStateVerificationResult =
  | { ok: true; payload: OAuthStatePayload }
  | { ok: false; reason: 'malformed' | 'bad_signature' | 'expired' };

export function signOAuthState(
  input: Omit<OAuthStatePayload, 'nonce' | 'exp'> & { nonce?: string },
  ttlSeconds = 900,
  rawSecret?: string
): string {
  const key = deriveKey(rawSecret ?? getOAuthStateSecret());
  const payload: OAuthStatePayload = {
    venueId: input.venueId,
    userId: input.userId,
    returnTo: input.returnTo,
    nonce: input.nonce || randomBytes(16).toString('hex'),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthStateDetailed(
  stateToken: string,
  rawSecret?: string
): OAuthStateVerificationResult {
  const trimmed = stateToken.trim();
  const dot = trimmed.indexOf('.');
  if (dot <= 0 || dot === trimmed.length - 1) {
    return { ok: false, reason: 'malformed' };
  }
  const encoded = trimmed.slice(0, dot);
  const providedSig = trimmed.slice(dot + 1);
  try {
    const key = deriveKey(rawSecret ?? getOAuthStateSecret());
    const expectedSig = createHmac('sha256', key).update(encoded).digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { ok: false, reason: 'bad_signature' };
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (!parsed.venueId || !parsed.userId || typeof parsed.exp !== 'number') {
      return { ok: false, reason: 'malformed' };
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return { ok: false, reason: 'expired' };
    }
    return { ok: true, payload: parsed };
  } catch {
    return { ok: false, reason: 'malformed' };
  }
}

export function verifyOAuthState(stateToken: string, rawSecret?: string): OAuthStatePayload | null {
  const res = verifyOAuthStateDetailed(stateToken, rawSecret);
  return res.ok ? res.payload : null;
}

export function timingSafeEqualString(aStr: string, bStr: string): boolean {
  if (!aStr || !bStr) return false;
  const a = Buffer.from(aStr, 'utf8');
  const b = Buffer.from(bStr, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyRazorpayHmacSignature(
  rawBody: string,
  providedSignature: string,
  webhookSecret: string
): boolean {
  if (!rawBody || !providedSignature || !webhookSecret) return false;
  const expectedHex = createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');
  try {
    const provided = Buffer.from(providedSignature.trim(), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    if (provided.length === 0 || provided.length !== expected.length) return false;
    return timingSafeEqual(provided, expected);
  } catch {
    return false;
  }
}
