export type VenuePaymentProvider = 'PHONEPE' | 'PAYTM' | 'RAZORPAY';
export type GatewayEnvironment = 'production' | 'sandbox';
export type PhonePeOnboardingMode = 'direct_oauth' | 'partner_submerchant' | 'legacy_salt';
export type PhonePeCheckoutFlow = 'standard_v2' | 'custom_v2';

export interface MerchantGatewayCredentials {
  venueId: string;
  provider: 'PHONEPE' | 'PAYTM';
  merchantId: string;
  secretKey: string;
  saltIndex: string;
  environment: GatewayEnvironment;
  /** PhonePe PG v2 OAuth Client ID (for `direct_oauth` mode) */
  clientId?: string | null;
  /** PhonePe PG v2 OAuth Client Version (defaults to `'1'`) */
  clientVersion?: string | null;
  /** `'direct_oauth'` (merchant's own v2 Client ID/Secret), `'partner_submerchant'` (`X-MERCHANT-ID` via BookTurfly Partner OAuth), or `'legacy_salt'` */
  onboardingMode?: PhonePeOnboardingMode;
  /** `'standard_v2'` (`/checkout/v2/pay` + `checkout.js` IFrame) or `'custom_v2'` (`/payments/v2/pay` direct QR/Intent) */
  checkoutFlow?: PhonePeCheckoutFlow;
  /** PhonePe PG v2 Webhook Basic/SHA256 Username */
  webhookUsername?: string | null;
  /** Decrypted PhonePe PG v2 Webhook Password */
  webhookPassword?: string | null;
}

export interface VenueGatewaySummary {
  provider: VenuePaymentProvider;
  merchantIdMasked: string | null;
  clientIdMasked?: string | null;
  clientVersion?: string;
  onboardingMode?: PhonePeOnboardingMode;
  checkoutFlow?: PhonePeCheckoutFlow;
  webhookUsername?: string | null;
  hasWebhookPassword?: boolean;
  saltIndex: string;
  environment: GatewayEnvironment;
  isVerified: boolean;
  lastVerifiedAt: string | null;
  lastError: string | null;
  hasSecretKey: boolean;
  partnerConfigured?: boolean;
  partnerOnboardingUrl?: string | null;
}

export interface PhonePeSubMerchantSummary {
  venueId: string;
  subMerchantId: string | null;
  legalBusinessName: string | null;
  businessType: string;
  panMasked: string | null;
  gstin: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  beneficiaryName: string | null;
  onboardingStatus: 'not_started' | 'submitted' | 'kyc_pending' | 'activated' | 'rejected';
  onboardingUrl: string | null;
  notes: string | null;
  activatedAt: string | null;
  updatedAt: string | null;
}

export interface DynamicQrPaymentInput {
  credentials: MerchantGatewayCredentials;
  bookingId?: string | null;
  lookupToken?: string | null;
  merchantTransactionId: string;
  amountPaise: number;
  description: string;
  expirySeconds: number;
  callbackBaseUrl: string;
  preferredMode?: 'qr' | 'intent';
  deviceOS?: 'ANDROID' | 'IOS';
  fetchImpl?: typeof fetch;
}

export interface DynamicQrPaymentResult {
  provider: VenuePaymentProvider;
  id: string;
  merchantTransactionId: string;
  providerTransactionId?: string | null;
  providerOrderId?: string | null;
  qrString: string | null;
  upiIntentUrl: string | null;
  /** PhonePe PG v2 Standard Checkout PayPage `redirectUrl` (`tokenUrl` for `PhonePeCheckout.transact` IFrame) */
  checkoutUrl?: string | null;
  imageUrl: string | null;
  status: 'created' | 'active' | 'pending';
  closeBy: number;
  amountPaise: number;
}

export interface GatewayStatusResult {
  provider: 'PHONEPE' | 'PAYTM';
  merchantTransactionId: string;
  providerTransactionId: string | null;
  providerOrderId?: string | null;
  status: 'pending' | 'captured' | 'failed' | 'expired';
  rawCode: string | null;
  amountPaise: number | null;
}

export interface GatewayTestResult {
  ok: boolean;
  provider: 'PHONEPE' | 'PAYTM';
  qrString?: string;
  checkoutUrl?: string;
  providerOrderId?: string;
  message: string;
}

export class MerchantGatewayError extends Error {
  readonly code: string;
  readonly status: number;
  readonly meta?: Record<string, unknown>;

  constructor(code: string, message: string, status = 502, meta?: Record<string, unknown>) {
    super(message);
    this.name = 'MerchantGatewayError';
    this.code = code;
    this.status = status;
    this.meta = meta;
  }
}

export const RAZORPAY_STANDARD_GATEWAY_FEE_PERCENT = 0.8;

export interface PhonePePartnerConfig {
  configured: boolean;
  clientId: string;
  clientSecret: string;
  clientVersion: string;
  environment: GatewayEnvironment;
  onboardingUrl: string;
  webhookUsername: string;
  webhookPassword: string;
}

export function getPhonePePartnerConfig(
  env: Record<string, string | undefined> = process.env
): PhonePePartnerConfig {
  const clientId = (env.PHONEPE_PARTNER_CLIENT_ID || '').trim();
  const clientSecret = (env.PHONEPE_PARTNER_CLIENT_SECRET || '').trim();
  const clientVersion = (env.PHONEPE_PARTNER_CLIENT_VERSION || '1').trim() || '1';
  const rawEnv = (env.PHONEPE_PARTNER_ENV || 'production').trim().toLowerCase();
  const environment: GatewayEnvironment = rawEnv === 'sandbox' ? 'sandbox' : 'production';
  const onboardingUrl =
    (env.PHONEPE_PARTNER_ONBOARDING_URL || '').trim() ||
    'https://business.phonepe.com/register';
  const webhookUsername = (env.PHONEPE_WEBHOOK_USERNAME || '').trim();
  const webhookPassword = (env.PHONEPE_WEBHOOK_PASSWORD || '').trim();

  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    clientVersion,
    environment,
    onboardingUrl,
    webhookUsername,
    webhookPassword,
  };
}

/**
 * PhonePe Payment Gateway (PG v2) is enabled by default for venue UPI Intent & Dynamic QR,
 * while Paytm for Business stays gated behind PAYTM_BUSINESS_ENABLED / DIRECT_MERCHANT_PG_ENABLED.
 */
export function isDirectMerchantProviderEnabled(
  provider: 'PHONEPE' | 'PAYTM',
  env: Record<string, string | undefined> = process.env
): boolean {
  if ((env.DIRECT_MERCHANT_PG_ENABLED || '').trim().toLowerCase() === 'true') {
    return true;
  }
  if (provider === 'PHONEPE') {
    const pgFlag = (env.PHONEPE_PG_ENABLED || '').trim().toLowerCase();
    if (pgFlag === 'false') return false;
    if (pgFlag === 'true') return true;
    return (env.PHONEPE_BUSINESS_ENABLED || '').trim().toLowerCase() !== 'false';
  }
  return (env.PAYTM_BUSINESS_ENABLED || '').trim().toLowerCase() === 'true';
}

export function isDirectMerchantPgEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    isDirectMerchantProviderEnabled('PHONEPE', env) ||
    isDirectMerchantProviderEnabled('PAYTM', env)
  );
}

export function maskMerchantId(value: string | null | undefined): string | null {
  const clean = (value || '').trim();
  if (!clean) return null;
  if (clean.length <= 6) return `${clean.slice(0, 2)}***`;
  return `${clean.slice(0, 4)}***${clean.slice(-3)}`;
}
