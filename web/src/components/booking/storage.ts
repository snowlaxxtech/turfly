import type { PaymentInfo } from './types';

const DETAILS_KEY = 'turfly:booking:details:v1';
const PENDING_KEY = 'turfly:booking:pending:v1';
const INSTALL_HINT_KEY = 'turfly:booking:install-hint:v1';
const PENDING_TTL_MS = 6 * 60 * 60 * 1000;

export interface RememberedDetails {
  name: string;
  phone: string;
  email: string;
}

export interface StoredPendingBooking {
  slug: string;
  code: string;
  amountPaise: number;
  balancePaise?: number | null;
  advancePaise?: number | null;
  expiresAt: string | null;
  dateStr: string;
  startTime: string;
  endTime: string;
  courtName: string;
  venueName: string;
  lookupToken: string;
  payment: PaymentInfo | null;
  savedAt: number;
}

function safeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function text(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

export function loadRememberedDetails(): RememberedDetails | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(DETAILS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const name = text(parsed.name, 120);
    const phone = text(parsed.phone, 20).replace(/\D/g, '').slice(-10);
    const email = text(parsed.email, 160);
    if (!name && !phone && !email) return null;
    return { name, phone, email };
  } catch {
    return null;
  }
}

export function saveRememberedDetails(details: RememberedDetails): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(
      DETAILS_KEY,
      JSON.stringify({
        name: details.name.slice(0, 120),
        phone: details.phone.replace(/\D/g, '').slice(-10),
        email: details.email.slice(0, 160),
      })
    );
  } catch {
    /* storage can be unavailable in private mode */
  }
}

export function loadPendingBooking(slug: string): StoredPendingBooking | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.slug !== slug) return null;
    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
    if (!savedAt || Date.now() - savedAt > PENDING_TTL_MS) {
      storage.removeItem(PENDING_KEY);
      return null;
    }
    const lookupToken = text(parsed.lookupToken, 128);
    const code = text(parsed.code, 40);
    if (!lookupToken || !code) return null;
    const payment = parsed.payment && typeof parsed.payment === 'object'
      ? (parsed.payment as PaymentInfo)
      : null;
    return {
      slug,
      code,
      amountPaise: typeof parsed.amountPaise === 'number' ? parsed.amountPaise : 0,
      balancePaise: typeof parsed.balancePaise === 'number' ? parsed.balancePaise : null,
      advancePaise: typeof parsed.advancePaise === 'number' ? parsed.advancePaise : null,
      expiresAt: text(parsed.expiresAt, 40) || null,
      dateStr: text(parsed.dateStr, 10),
      startTime: text(parsed.startTime, 5),
      endTime: text(parsed.endTime, 5),
      courtName: text(parsed.courtName, 120),
      venueName: text(parsed.venueName, 160),
      lookupToken,
      payment,
      savedAt,
    };
  } catch {
    return null;
  }
}

export function savePendingBooking(booking: Omit<StoredPendingBooking, 'savedAt'>): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(PENDING_KEY, JSON.stringify({ ...booking, savedAt: Date.now() }));
  } catch {
    /* best effort */
  }
}

export function clearPendingBooking(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(PENDING_KEY);
  } catch {
    /* best effort */
  }
}

export function installHintDismissed(): boolean {
  const storage = safeStorage();
  if (!storage) return false;
  try {
    return storage.getItem(INSTALL_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstallHint(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(INSTALL_HINT_KEY, '1');
  } catch {
    /* best effort */
  }
}
