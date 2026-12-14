export type VenuePaymentProvider = 'PHONEPE' | 'PAYTM' | 'RAZORPAY';
export type GatewayEnvironment = 'production' | 'sandbox';

export interface MerchantGatewayCredentials {
  venueId: string;
  provider: 'PHONEPE' | 'PAYTM';
  merchantId: string;
  secretKey: string;
  saltIndex: string;
  environment: GatewayEnvironment;
}

export interface VenueGatewaySummary {
  provider: VenuePaymentProvider;
  merchantIdMasked: string | null;
  saltIndex: string;
  environment: GatewayEnvironment;
  isVerified: boolean;
  lastVerifiedAt: string | null;
  lastError: string | null;
  hasSecretKey: boolean;
}

export interface DynamicQrPaymentInput {
  credentials: MerchantGatewayCredentials;
  bookingId?: string | null;
  merchantTransactionId: string;
  amountPaise: number;
  description: string;
  expirySeconds: number;
  callbackBaseUrl: string;
  fetchImpl?: typeof fetch;
}

export interface DynamicQrPaymentResult {
  provider: VenuePaymentProvider;
  id: string;
  merchantTransactionId: string;
  providerTransactionId?: string | null;
  qrString: string | null;
  upiIntentUrl: string | null;
  imageUrl: string | null;
  status: 'created' | 'active' | 'pending';
  closeBy: number;
  amountPaise: number;
}

export interface GatewayStatusResult {
  provider: 'PHONEPE' | 'PAYTM';
  merchantTransactionId: string;
  providerTransactionId: string | null;
  status: 'pending' | 'captured' | 'failed' | 'expired';
  rawCode: string | null;
  amountPaise: number | null;
}

export interface GatewayTestResult {
  ok: boolean;
  provider: 'PHONEPE' | 'PAYTM';
  qrString?: string;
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

/**
 * PhonePe Business is enabled by default for pilot venues (2 months free promo),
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
