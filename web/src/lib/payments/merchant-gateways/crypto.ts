import 'server-only';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { decryptToken, encryptToken } from '@/lib/payments/razorpay-crypto';

const PAYTM_IV = Buffer.from('@@@@&&&&####$$$$', 'utf8');
const PAYTM_SALT_CHARS =
  '9876543210ZYXWVUTSRQPONMLKJIHGFEDCBAabcdefghijklmnopqrstuvwxyz!@#$&_';

function resolveEncryptionKey(explicitKey?: string): string {
  const key =
    explicitKey?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.PAYMENT_ENCRYPTION_KEY?.trim() ||
    process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.RAZORPAY_CLIENT_SECRET?.trim() ||
    '';
  if (!key) {
    throw new Error('ENCRYPTION_KEY, PAYMENT_ENCRYPTION_KEY, or RAZORPAY_TOKEN_ENCRYPTION_KEY is not configured');
  }
  return key;
}

export function encryptMerchantSecret(plaintext: string, explicitKey?: string): string {
  return encryptToken(plaintext, resolveEncryptionKey(explicitKey));
}

export function decryptMerchantSecret(ciphertext: string, explicitKey?: string): string {
  return decryptToken(ciphertext, resolveEncryptionKey(explicitKey));
}

/**
 * PhonePe X-VERIFY header for POST API requests:
 * SHA256(base64Payload + apiEndpoint + saltKey) + "###" + saltIndex
 */
export function computePhonePeChecksum(
  base64Payload: string,
  endpoint: string,
  saltKey: string,
  saltIndex = '1'
): string {
  const hash = createHash('sha256')
    .update(`${base64Payload}${endpoint}${saltKey}`, 'utf8')
    .digest('hex');
  return `${hash}###${saltIndex || '1'}`;
}

/**
 * PhonePe X-VERIFY header for GET transaction status calls:
 * SHA256(apiEndpoint + saltKey) + "###" + saltIndex
 */
export function computePhonePeStatusChecksum(
  endpoint: string,
  saltKey: string,
  saltIndex = '1'
): string {
  const hash = createHash('sha256')
    .update(`${endpoint}${saltKey}`, 'utf8')
    .digest('hex');
  return `${hash}###${saltIndex || '1'}`;
}

/**
 * Verify PhonePe S2S callback X-VERIFY header:
 * Expected: SHA256(base64Response + saltKey) + "###" + saltIndex
 */
export function verifyPhonePeCallbackChecksum(
  base64Response: string,
  providedXVerify: string,
  saltKey: string,
  expectedSaltIndex = '1'
): boolean {
  if (!base64Response || !providedXVerify || !saltKey) return false;
  const parts = providedXVerify.trim().split('###');
  if (parts.length !== 2) return false;
  const [providedHash, providedIndex] = parts;
  if (!providedHash || providedIndex !== String(expectedSaltIndex || '1')) return false;

  const expectedHash = createHash('sha256')
    .update(`${base64Response}${saltKey}`, 'utf8')
    .digest('hex');

  try {
    const a = Buffer.from(providedHash.toLowerCase(), 'hex');
    const b = Buffer.from(expectedHash.toLowerCase(), 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function paytmCipherAlgo(key: Buffer): 'aes-128-cbc' | 'aes-192-cbc' | 'aes-256-cbc' {
  if (key.length === 16) return 'aes-128-cbc';
  if (key.length === 24) return 'aes-192-cbc';
  if (key.length === 32) return 'aes-256-cbc';
  throw new Error('Paytm Merchant Key must be 16, 24, or 32 bytes long');
}

function generatePaytmSalt(length = 4): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += PAYTM_SALT_CHARS[bytes[i] % PAYTM_SALT_CHARS.length];
  }
  return out;
}

/**
 * Official Paytm Checksum algorithm (pure node:crypto, compatible with paytmchecksum):
 * AES-CBC(SHA256(paramsString + "|" + salt) + salt, merchantKey, IV="@@@@&&&&####$$$$")
 */
export function generatePaytmSignature(paramsString: string, merchantKey: string): string {
  const keyBuf = Buffer.from(merchantKey, 'utf8');
  const algo = paytmCipherAlgo(keyBuf);
  const salt = generatePaytmSalt(4);
  const hashWithSalt =
    createHash('sha256').update(`${paramsString}|${salt}`, 'utf8').digest('hex') + salt;
  const cipher = createCipheriv(algo, keyBuf, PAYTM_IV);
  let encrypted = cipher.update(hashWithSalt, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return encrypted;
}

/**
 * Verify Paytm signature/CHECKSUMHASH over a serialized JSON body or sorted pipe-delimited string.
 */
export function verifyPaytmSignature(
  paramsString: string,
  merchantKey: string,
  checksum: string
): boolean {
  if (!paramsString || !merchantKey || !checksum) return false;
  try {
    const keyBuf = Buffer.from(merchantKey, 'utf8');
    const algo = paytmCipherAlgo(keyBuf);
    const decipher = createDecipheriv(algo, keyBuf, PAYTM_IV);
    let decrypted = decipher.update(checksum.trim(), 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    if (decrypted.length < 68) return false;
    const salt = decrypted.slice(decrypted.length - 4);
    const expected =
      createHash('sha256').update(`${paramsString}|${salt}`, 'utf8').digest('hex') + salt;
    const a = Buffer.from(decrypted, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Canonical Paytm form-encoded webhook parameter serialization (keys sorted ascending,
 * excluding CHECKSUMHASH, joined with "|").
 */
export function serializePaytmFormParams(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== 'CHECKSUMHASH')
    .sort()
    .map((k) => {
      const value = params[k];
      return value === null || value === undefined || value.toLowerCase() === 'null' ? '' : value;
    })
    .join('|');
}
