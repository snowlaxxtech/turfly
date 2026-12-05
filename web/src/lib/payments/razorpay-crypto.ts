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

export interface OAuthStatePayload {
  venueId: string;
  userId: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export function signOAuthState(
  input: Omit<OAuthStatePayload, 'nonce' | 'exp'>,
  ttlSeconds = 600,
  rawSecret?: string
): string {
  const key = deriveKey(rawSecret);
  const payload: OAuthStatePayload = {
    ...input,
    nonce: randomBytes(16).toString('hex'),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(stateToken: string, rawSecret?: string): OAuthStatePayload | null {
  const dot = stateToken.indexOf('.');
  if (dot <= 0 || dot === stateToken.length - 1) return null;
  const encoded = stateToken.slice(0, dot);
  const providedSig = stateToken.slice(dot + 1);
  try {
    const key = deriveKey(rawSecret);
    const expectedSig = createHmac('sha256', key).update(encoded).digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (!parsed.venueId || !parsed.userId || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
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
