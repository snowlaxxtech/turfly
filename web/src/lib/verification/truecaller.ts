/**
 * Truecaller Web SDK verification adapter (1-tap mWeb/Android verification).
 *
 * Designed to plug cleanly into the provider-agnostic PhoneVerificationProvider
 * architecture so any future SMS OTP provider (MSG91, Twilio, Kaleyra, etc.)
 * can coexist or replace it via env config without changing UI/routes.
 */
import { randomBytes } from 'node:crypto';
import {
  normalizePhoneE164,
  type PhoneAlternativeVerificationResult,
  type PhoneOtpSendInput,
  type PhoneOtpSendResult,
  type PhoneOtpVerifyInput,
  type PhoneOtpVerifyResult,
  type PhoneVerificationProvider,
  type PhoneVerificationStatusResult,
} from './phone';

export interface TruecallerConfig {
  appKey: string;
  callbackUrl: string;
  partnerName: string;
  appOrigin: string;
  configured: boolean;
}

export function getTruecallerConfig(
  env: Record<string, string | undefined> = process.env
): TruecallerConfig {
  const appKey = (env.TRUECALLER_APP_KEY || '').trim();
  const appOrigin = (env.NEXT_PUBLIC_APP_URL || 'https://bookturfly.in').trim().replace(/\/+$/, '');
  const callbackUrl = (env.TRUECALLER_CALLBACK_URL || `${appOrigin}/auth/true-sdk`).trim();
  const partnerName = (env.TRUECALLER_APP_NAME || 'BookTurfly').trim();
  return {
    appKey,
    callbackUrl,
    partnerName,
    appOrigin,
    configured: Boolean(appKey && callbackUrl),
  };
}

export function generateTruecallerNonce(): string {
  // Truecaller requires an alphanumeric requestNonce between 8 and 64 chars.
  return randomBytes(16).toString('hex');
}

/**
 * Builds the official Truecaller Web SDK deep-link URI.
 */
export function buildTruecallerDeepLink(params: {
  requestNonce: string;
  config?: TruecallerConfig;
}): string {
  const cfg = params.config ?? getTruecallerConfig();
  const query = new URLSearchParams({
    type: 'btmsheet',
    requestNonce: params.requestNonce,
    partnerKey: cfg.appKey,
    partnerName: cfg.partnerName,
    lang: 'en',
    privacyUrl: `${cfg.appOrigin}/privacy`,
    termsUrl: `${cfg.appOrigin}/terms`,
    loginPrefix: 'continue',
    loginSuffix: 'verifymobile',
    ctaPrefix: 'continuewith',
    ctaColor: '#13573d',
    ctaTextColor: '#ffffff',
    btnShape: 'round',
    skipOption: 'useanother',
    ttl: '8000',
  });
  return `truecallersdk://truesdk/web_verify?${query.toString()}`;
}

/**
 * SSRF protection: only fetch Truecaller profiles from verified HTTPS *.truecaller.com hosts.
 */
export function isAllowedTruecallerEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'truecaller.com' || host.endsWith('.truecaller.com');
  } catch {
    return false;
  }
}

export interface TruecallerProfileResult {
  ok: boolean;
  phone?: string;
  firstName?: string;
  lastName?: string;
  error?: string;
}

export async function fetchTruecallerVerifiedProfile(
  endpoint: string,
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<TruecallerProfileResult> {
  if (!isAllowedTruecallerEndpoint(endpoint)) {
    return { ok: false, error: 'invalid_endpoint' };
  }
  if (!accessToken || accessToken.length < 8) {
    return { ok: false, error: 'missing_access_token' };
  }
  try {
    const res = await fetchImpl(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      return { ok: false, error: `truecaller_http_${res.status}` };
    }
    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    const rawPhone =
      (Array.isArray(data.phoneNumbers) && data.phoneNumbers[0] ? String(data.phoneNumbers[0]) : '') ||
      (typeof data.phoneNumber === 'string' ? data.phoneNumber : '') ||
      (typeof data.phone === 'string' ? data.phone : '');
    const phone = normalizePhoneE164(rawPhone);
    if (!phone) {
      return { ok: false, error: 'invalid_phone_in_profile' };
    }
    return {
      ok: true,
      phone,
      firstName: typeof data.name?.first === 'string' ? data.name.first : undefined,
      lastName: typeof data.name?.last === 'string' ? data.name.last : undefined,
    };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}

/**
 * Pluggable PhoneVerificationProvider implementation for Truecaller SDK.
 */
export class TruecallerVerificationAdapter implements PhoneVerificationProvider {
  readonly name = 'truecaller';
  readonly configured: boolean;
  private readonly cfg: TruecallerConfig;

  constructor(env: Record<string, string | undefined> = process.env) {
    this.cfg = getTruecallerConfig(env);
    this.configured = this.cfg.configured;
  }

  async sendOtp(_input: PhoneOtpSendInput): Promise<PhoneOtpSendResult> {
    return { ok: false, error: 'not_supported' };
  }

  async verifyOtp(_input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
    return { ok: false, status: 'failed', error: 'not_supported' };
  }

  async startAlternativeVerification(_input: {
    phone: string;
  }): Promise<PhoneAlternativeVerificationResult> {
    if (!this.configured) {
      return { ok: false, provider: 'truecaller', error: 'not_configured' };
    }
    return { ok: true, provider: 'truecaller' };
  }

  async checkVerificationStatus(_input: {
    challengeId: string;
  }): Promise<PhoneVerificationStatusResult> {
    return { status: 'pending' };
  }
}
