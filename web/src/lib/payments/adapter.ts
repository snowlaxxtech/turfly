/**
 * Payment provider boundary. The domain never touches gateway specifics.
 * Modes:
 * - unconfigured (default): no online payments; pay_at_venue only.
 * - mock: fake provider for local dev/tests only  -  rejected in production builds.
 * - live: real provider (adapter behind `createOrder`/`verifyWebhook`).
 */

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type EnabledPaymentMethod =
  | 'pay_at_venue'
  | 'upi'
  | 'upi_qr'
  | 'card'
  | 'netbanking'
  | 'wallet';

export type PaymentOrderStatus = 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';

export interface PaymentOrderRequest {
  bookingId: string;
  amountPaise: number;
  currency: 'INR';
  userId: string | null;
  customerEmail: string | null;
  customerPhone?: string | null;
  merchantAccountId?: string | null;
}

export interface PaymentOrder {
  provider: string;
  providerOrderId: string;
  checkoutUrl: string | null;
  amountPaise?: number;
  reference?: string;
  upiUri?: string;
  paymentSessionId?: string;
}

export interface PaymentWebhookEvent {
  eventId: string;
  eventType?: string;
  orderStatus: 'captured' | 'failed' | 'refunded';
  providerOrderId: string;
  providerPaymentId: string | null;
  amountPaise?: number | null;
  currency?: string | null;
}

export interface ProviderOrderStatus {
  providerOrderId: string;
  providerPaymentId: string | null;
  status: PaymentOrderStatus;
  amountPaise: number | null;
  currency: string;
}

export interface PaymentRefundRequest {
  providerOrderId: string;
  providerPaymentId?: string | null;
  amountPaise: number;
  idempotencyKey?: string | null;
  reason?: string | null;
}

export interface PaymentRefund {
  providerRefundId: string;
  providerOrderId: string;
  status: 'pending' | 'completed' | 'failed';
  amountPaise: number;
  currency: string;
}

export interface ProviderCapabilities {
  onlineCheckout: boolean;
  payAtVenue: boolean;
  upiQr: boolean;
  orderStatus: boolean;
  refunds: boolean;
  webhooks: boolean;
  methods: EnabledPaymentMethod[];
}

export type PaymentErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNSUPPORTED'
  | 'UNSUPPORTED_EVENT'
  | 'INVALID_SIGNATURE'
  | 'STALE_WEBHOOK'
  | 'INVALID_REQUEST'
  | 'PROVIDER_ERROR';

export class PaymentProviderError extends Error {
  constructor(
    readonly code: PaymentErrorCode,
    message: string,
    readonly status: number = 500
  ) {
    super(message);
    this.name = 'PaymentProviderError';
  }
}

export interface PaymentAdapter {
  readonly name: string;
  readonly configured: boolean;
  readonly capabilities: ProviderCapabilities;
  /** Public, browser-safe checkout configuration (never secrets). */
  checkoutConfig?(): Record<string, unknown>;
  enabledMethods(): EnabledPaymentMethod[];
  createOrder(req: PaymentOrderRequest): Promise<PaymentOrder>;
  /** Verify a webhook request came from the provider (raw body + headers). Throws when invalid. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentWebhookEvent>;
  getOrder?(providerOrderId: string): Promise<ProviderOrderStatus>;
  createRefund?(req: PaymentRefundRequest): Promise<PaymentRefund>;
}

export const PAYMENT_PROVIDER_CAPABILITIES = {
  none: {
    onlineCheckout: false,
    payAtVenue: true,
    upiQr: false,
    orderStatus: false,
    refunds: false,
    webhooks: false,
    methods: ['pay_at_venue'],
  },
  mock: {
    onlineCheckout: true,
    payAtVenue: true,
    upiQr: false,
    orderStatus: false,
    refunds: false,
    webhooks: true,
    methods: ['pay_at_venue', 'upi', 'card'],
  },
  pay_at_venue: {
    onlineCheckout: false,
    payAtVenue: true,
    upiQr: false,
    orderStatus: false,
    refunds: false,
    webhooks: false,
    methods: ['pay_at_venue'],
  },
  upi_qr: {
    onlineCheckout: false,
    payAtVenue: true,
    upiQr: true,
    orderStatus: false,
    refunds: false,
    webhooks: false,
    methods: ['pay_at_venue', 'upi'],
  },
  razorpay: {
    onlineCheckout: true,
    payAtVenue: true,
    upiQr: false,
    orderStatus: true,
    refunds: true,
    webhooks: true,
    methods: ['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet'],
  },
  cashfree: {
    onlineCheckout: true,
    payAtVenue: true,
    upiQr: false,
    orderStatus: true,
    refunds: true,
    webhooks: true,
    methods: ['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet'],
  },
} satisfies Record<string, ProviderCapabilities>;

function envValue(name: string): string | null {
  const value = process.env[name];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeBufferEqual(left: Buffer, right: Buffer): boolean {
  return left.length === right.length && timingSafeEqual(left, right);
}

export function secureSignatureEqual(
  provided: string,
  expected: string,
  encoding: 'hex' | 'base64' | 'utf8' = 'utf8'
): boolean {
  if (!provided || !expected) return false;
  try {
    if (encoding === 'hex') {
      if (!/^[0-9a-f]+$/i.test(provided) || !/^[0-9a-f]+$/i.test(expected)) return false;
      if (provided.length !== expected.length) return false;
      return safeBufferEqual(Buffer.from(provided, 'hex'), Buffer.from(expected, 'hex'));
    }
    if (encoding === 'base64') {
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(provided)) return false;
      const providedBuffer = Buffer.from(provided, 'base64');
      const expectedBuffer = Buffer.from(expected, 'base64');
      return safeBufferEqual(providedBuffer, expectedBuffer);
    }
    return safeBufferEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

function hmacHex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function hmacBase64(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64');
}

function payloadEventId(rawBody: string): string {
  return createHash('sha256').update(rawBody).digest('hex');
}

function rupeesToPaise(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return null;
    const paise = Math.round(value * 100);
    return Number.isSafeInteger(paise) ? paise : null;
  }
  if (typeof value === 'string') {
    const raw = value.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
    const [whole, fraction = ''] = raw.split('.');
    const wholePaise = Number(whole) * 100;
    if (!Number.isSafeInteger(wholePaise)) return null;
    const paise = wholePaise + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(paise) ? paise : null;
  }
  return null;
}

function paiseToRupees(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

function parseUnixTimestampMs(value: string): number | null {
  if (!/^\d{10,13}$/.test(value)) return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  return value.length >= 13 ? numeric : numeric * 1000;
}

const WEBHOOK_MAX_AGE_MS = 5 * 60 * 1000;

export class UnconfiguredProvider implements PaymentAdapter {
  readonly name = 'none';
  readonly configured = false;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.none;
  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue'];
  }
  async createOrder(_req: PaymentOrderRequest): Promise<PaymentOrder> {
    throw new PaymentProviderError(
      'NOT_CONFIGURED',
      'Online payments are not configured. See docs/PAYMENT_INTEGRATION.md.',
      501
    );
  }
  async verifyWebhook(_rawBody: string, _headers: Headers): Promise<PaymentWebhookEvent> {
    throw new PaymentProviderError('NOT_CONFIGURED', 'Online payments are not configured.', 501);
  }
}

export class PayAtVenueProvider implements PaymentAdapter {
  readonly name = 'pay_at_venue';
  readonly configured = true;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.pay_at_venue;
  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue'];
  }
  async createOrder(_req: PaymentOrderRequest): Promise<PaymentOrder> {
    throw new PaymentProviderError('UNSUPPORTED', 'Pay at venue has no online order.', 400);
  }
  async verifyWebhook(_rawBody: string, _headers: Headers): Promise<PaymentWebhookEvent> {
    throw new PaymentProviderError('UNSUPPORTED', 'Pay at venue has no webhook.', 400);
  }
}

export class MockProvider implements PaymentAdapter {
  readonly name = 'mock';
  readonly configured = true;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.mock;
  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue', 'upi', 'card'];
  }
  async createOrder(req: PaymentOrderRequest): Promise<PaymentOrder> {
    if (process.env.NODE_ENV === 'production') {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Mock payments are forbidden in production.', 501);
    }
    return {
      provider: 'mock',
      providerOrderId: `mo_${req.bookingId.slice(0, 8)}_dev`,
      checkoutUrl: `/booking/mock-pay?booking=${req.bookingId}`,
      amountPaise: req.amountPaise,
    };
  }
  async verifyWebhook(rawBody: string): Promise<PaymentWebhookEvent> {
    if (process.env.NODE_ENV === 'production') {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Mock webhook forbidden in production.', 501);
    }
    const evt = JSON.parse(rawBody) as {
      event_id?: string;
      order_id?: string;
      status?: string;
      amount?: number;
      currency?: string;
    };
    if (!evt.event_id || !evt.order_id) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Mock webhook is missing an event id or order id.', 400);
    }
    const status = evt.status;
    return {
      eventId: evt.event_id,
      orderStatus:
        status === 'captured' || status === 'failed' || status === 'refunded' ? status : 'failed',
      providerOrderId: evt.order_id,
      providerPaymentId: null,
      amountPaise: typeof evt.amount === 'number' ? evt.amount : null,
      currency: evt.currency || 'INR',
    };
  }
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  apiBase: string;
  webhookSecret: string;
}

export class RazorpayProvider implements PaymentAdapter {
  readonly name = 'razorpay';
  readonly configured: boolean;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.razorpay;

  constructor(private cfg: RazorpayConfig) {
    this.configured = Boolean(
      cfg.keyId && cfg.keySecret && cfg.webhookSecret && cfg.apiBase
    );
  }

  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet'];
  }

  checkoutConfig() {
    return { provider: 'razorpay', key_id: this.cfg.keyId, checkout: 'razorpay-checkout' };
  }

  private authHeader(): string {
    return `Basic ${Buffer.from(`${this.cfg.keyId}:${this.cfg.keySecret}`).toString('base64')}`;
  }

  async createOrder(req: PaymentOrderRequest): Promise<PaymentOrder> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Razorpay is not configured.', 501);
    }
    const res = await fetch(`${this.cfg.apiBase}/v1/orders`, {
      method: 'POST',
      headers: {
        Authorization: this.authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: req.amountPaise,
        currency: req.currency,
        receipt: req.bookingId,
        notes: { booking_id: req.bookingId },
      }),
    });
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider order failed (${res.status})`, 502);
    }
    const order = (await res.json()) as { id: string };
    return {
      provider: 'razorpay',
      providerOrderId: order.id,
      checkoutUrl: null,
      amountPaise: req.amountPaise,
    };
  }

  async getOrder(providerOrderId: string): Promise<ProviderOrderStatus> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Razorpay is not configured.', 501);
    }
    const res = await fetch(`${this.cfg.apiBase}/v1/orders/${encodeURIComponent(providerOrderId)}`, {
      headers: { Authorization: this.authHeader() },
    });
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider status failed (${res.status})`, 502);
    }
    const order = (await res.json()) as {
      id?: string;
      status?: string;
      amount?: number;
      currency?: string;
    };
    const status: PaymentOrderStatus =
      order.status === 'paid'
        ? 'captured'
        : order.status === 'attempted'
          ? 'authorized'
          : order.status === 'created'
            ? 'created'
            : 'failed';
    return {
      providerOrderId: order.id || providerOrderId,
      providerPaymentId: null,
      status,
      amountPaise: typeof order.amount === 'number' ? order.amount : null,
      currency: order.currency || 'INR',
    };
  }

  async createRefund(req: PaymentRefundRequest): Promise<PaymentRefund> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Razorpay is not configured.', 501);
    }
    if (!req.providerPaymentId) {
      throw new PaymentProviderError(
        'INVALID_REQUEST',
        'Razorpay refunds require the captured provider payment id.',
        400
      );
    }
    const res = await fetch(
      `${this.cfg.apiBase}/v1/payments/${encodeURIComponent(req.providerPaymentId)}/refunds`,
      {
        method: 'POST',
        headers: {
          Authorization: this.authHeader(),
          'Content-Type': 'application/json',
          ...(req.idempotencyKey ? { 'X-Razorpay-Idempotency-Key': req.idempotencyKey } : {}),
        },
        body: JSON.stringify({
          amount: req.amountPaise,
          currency: 'INR',
          notes: {
            order_id: req.providerOrderId,
            reason: req.reason || '',
            idempotency_key: req.idempotencyKey || '',
          },
        }),
      }
    );
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider refund failed (${res.status})`, 502);
    }
    const refund = (await res.json()) as {
      id?: string;
      status?: string;
      amount?: number;
      currency?: string;
    };
    return {
      providerRefundId: refund.id || '',
      providerOrderId: req.providerOrderId,
      status:
        refund.status === 'processed'
          ? 'completed'
          : refund.status === 'failed'
            ? 'failed'
            : 'pending',
      amountPaise: typeof refund.amount === 'number' ? refund.amount : req.amountPaise,
      currency: refund.currency || 'INR',
    };
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentWebhookEvent> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Razorpay is not configured.', 501);
    }
    const signature = headers.get('x-razorpay-signature') || '';
    const expected = hmacHex(this.cfg.webhookSecret, rawBody);
    if (!secureSignatureEqual(signature, expected, 'hex')) {
      throw new PaymentProviderError('INVALID_SIGNATURE', 'Invalid webhook signature', 401);
    }

    const evt = JSON.parse(rawBody) as Record<string, any>;
    const eventName = typeof evt.event === 'string' ? evt.event : '';
    const payment = isRecord(evt.payload?.payment?.entity) ? evt.payload.payment.entity : {};
    const refund = isRecord(evt.payload?.refund?.entity) ? evt.payload.refund.entity : {};
    const orderId: string | undefined = payment.order_id || refund.order_id || evt.payload?.order?.entity?.id;
    if (!orderId) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Webhook is missing an order id.', 400);
    }

    let orderStatus: PaymentWebhookEvent['orderStatus'];
    let amountPaise: number | null = null;
    let providerPaymentId: string | null = payment.id || refund.payment_id || null;
    let currency = payment.currency || refund.currency || 'INR';

    if (eventName === 'payment.captured') {
      orderStatus = 'captured';
      amountPaise = typeof payment.amount === 'number' ? payment.amount : null;
    } else if (eventName === 'payment.failed') {
      orderStatus = 'failed';
      amountPaise = typeof payment.amount === 'number' ? payment.amount : null;
    } else if (eventName === 'refund.processed') {
      orderStatus = 'refunded';
      amountPaise = null;
      providerPaymentId = refund.payment_id || providerPaymentId;
      currency = refund.currency || currency;
    } else {
      throw new PaymentProviderError(
        'UNSUPPORTED_EVENT',
        `Unsupported Razorpay event: ${eventName || 'unknown'}`,
        202
      );
    }

    return {
      eventId: typeof evt.id === 'string' && evt.id ? evt.id : `${eventName}:${orderId}`,
      eventType: eventName,
      orderStatus,
      providerOrderId: orderId,
      providerPaymentId,
      amountPaise,
      currency,
    };
  }
}

export interface CashfreeConfig {
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  apiBase: string;
  apiVersion?: string;
}

export class CashfreeProvider implements PaymentAdapter {
  readonly name = 'cashfree';
  readonly configured: boolean;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.cashfree;
  private lastPaymentSessionId: string | null = null;

  constructor(private cfg: CashfreeConfig) {
    this.configured = Boolean(cfg.clientId && cfg.clientSecret && cfg.apiBase);
  }

  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet'];
  }

  checkoutConfig() {
    return {
      provider: 'cashfree',
      mode: this.cfg.apiBase.includes('sandbox') ? 'sandbox' : 'production',
      checkout: 'cashfree-checkout',
      ...(this.lastPaymentSessionId ? { payment_session_id: this.lastPaymentSessionId } : {}),
    };
  }

  private headers(): Record<string, string> {
    return {
      'x-client-id': this.cfg.clientId,
      'x-client-secret': this.cfg.clientSecret,
      'x-api-version': this.cfg.apiVersion || '2023-08-01',
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  private orderIdFor(bookingId: string): string {
    const compact = bookingId.replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
    return `tf_${compact}_${Date.now().toString(36)}`;
  }

  async createOrder(req: PaymentOrderRequest): Promise<PaymentOrder> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Cashfree is not configured.', 501);
    }
    if (!Number.isSafeInteger(req.amountPaise) || req.amountPaise <= 0) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Invalid order amount.', 400);
    }
    const orderId = this.orderIdFor(req.bookingId);
    const customerDetails: Record<string, string> = {
      customer_id: req.userId || `guest_${req.bookingId.replace(/-/g, '').slice(0, 20)}`,
    };
    if (req.customerEmail) customerDetails.customer_email = req.customerEmail;
    if (req.customerPhone) customerDetails.customer_phone = req.customerPhone;

    const res = await fetch(`${this.cfg.apiBase}/orders`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        order_id: orderId,
        order_amount: paiseToRupees(req.amountPaise),
        order_currency: req.currency,
        customer_details: customerDetails,
        order_note: `BookTurfly booking ${req.bookingId}`,
        order_tags: { booking_id: req.bookingId },
      }),
    });
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider order failed (${res.status})`, 502);
    }
    const order = (await res.json()) as {
      order_id?: string;
      payment_session_id?: string;
      order_status?: string;
    };
    if (!order.order_id) {
      throw new PaymentProviderError('PROVIDER_ERROR', 'Provider order response was incomplete.', 502);
    }
    this.lastPaymentSessionId = order.payment_session_id || null;
    return {
      provider: 'cashfree',
      providerOrderId: order.order_id,
      checkoutUrl: null,
      amountPaise: req.amountPaise,
      paymentSessionId: order.payment_session_id,
    };
  }

  async getOrder(providerOrderId: string): Promise<ProviderOrderStatus> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Cashfree is not configured.', 501);
    }
    const res = await fetch(`${this.cfg.apiBase}/orders/${encodeURIComponent(providerOrderId)}`, {
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider status failed (${res.status})`, 502);
    }
    const order = (await res.json()) as {
      order_id?: string;
      order_status?: string;
      order_amount?: number | string;
      order_currency?: string;
    };
    const status: PaymentOrderStatus =
      order.order_status === 'PAID'
        ? 'captured'
        : order.order_status === 'ACTIVE'
          ? 'created'
          : order.order_status === 'EXPIRED' || order.order_status === 'TERMINATED'
            ? 'failed'
            : 'created';
    return {
      providerOrderId: order.order_id || providerOrderId,
      providerPaymentId: null,
      status,
      amountPaise: rupeesToPaise(order.order_amount),
      currency: order.order_currency || 'INR',
    };
  }

  async createRefund(req: PaymentRefundRequest): Promise<PaymentRefund> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Cashfree is not configured.', 501);
    }
    if (!Number.isSafeInteger(req.amountPaise) || req.amountPaise <= 0) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Invalid refund amount.', 400);
    }
    const refundId =
      (req.idempotencyKey || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) ||
      `rf_${req.providerOrderId.replace(/[^A-Za-z0-9]/g, '').slice(0, 20)}_${Date.now().toString(36)}`;
    const res = await fetch(
      `${this.cfg.apiBase}/orders/${encodeURIComponent(req.providerOrderId)}/refunds`,
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          refund_id: refundId,
          refund_amount: paiseToRupees(req.amountPaise),
          refund_note: req.reason || 'BookTurfly refund',
        }),
      }
    );
    if (!res.ok) {
      throw new PaymentProviderError('PROVIDER_ERROR', `Provider refund failed (${res.status})`, 502);
    }
    const refund = (await res.json()) as {
      cf_refund_id?: string | number;
      refund_status?: string;
      refund_amount?: number | string;
      refund_currency?: string;
    };
    return {
      providerRefundId: String(refund.cf_refund_id || refundId),
      providerOrderId: req.providerOrderId,
      status:
        refund.refund_status === 'SUCCESS'
          ? 'completed'
          : refund.refund_status === 'FAILED' || refund.refund_status === 'CANCELLED'
            ? 'failed'
            : 'pending',
      amountPaise: rupeesToPaise(refund.refund_amount) ?? req.amountPaise,
      currency: refund.refund_currency || 'INR',
    };
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentWebhookEvent> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Cashfree is not configured.', 501);
    }
    const signature = headers.get('x-webhook-signature') || '';
    const timestamp = headers.get('x-webhook-timestamp') || '';
    if (!signature || !timestamp) {
      throw new PaymentProviderError('INVALID_SIGNATURE', 'Invalid webhook signature', 401);
    }

    const timestampMs = parseUnixTimestampMs(timestamp);
    if (timestampMs === null) {
      throw new PaymentProviderError('INVALID_SIGNATURE', 'Invalid webhook signature', 401);
    }
    if (Math.abs(Date.now() - timestampMs) > WEBHOOK_MAX_AGE_MS) {
      throw new PaymentProviderError('STALE_WEBHOOK', 'Stale webhook timestamp', 401);
    }

    if (!this.cfg.webhookSecret) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'Cashfree webhook secret is not configured.', 501);
    }
    const expected = hmacBase64(this.cfg.webhookSecret, `${timestamp}${rawBody}`);
    if (!secureSignatureEqual(signature, expected, 'base64')) {
      throw new PaymentProviderError('INVALID_SIGNATURE', 'Invalid webhook signature', 401);
    }

    const evt = JSON.parse(rawBody) as Record<string, any>;
    const eventType = typeof evt.type === 'string' ? evt.type : '';
    const data = isRecord(evt.data) ? evt.data : {};
    const order = isRecord(data.order) ? data.order : {};
    const payment = isRecord(data.payment) ? data.payment : {};
    const refund = isRecord(data.refund) ? data.refund : {};
    const orderId: string | undefined = order.order_id || payment.order_id || refund.order_id;
    if (!orderId) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Webhook is missing an order id.', 400);
    }

    const uppercaseType = eventType.toUpperCase();
    let orderStatus: PaymentWebhookEvent['orderStatus'];
    let amountPaise: number | null = null;
    let currency = payment.payment_currency || order.order_currency || 'INR';

    if (
      uppercaseType.includes('PAYMENT_SUCCESS') ||
      payment.payment_status === 'SUCCESS' ||
      order.order_status === 'PAID'
    ) {
      orderStatus = 'captured';
      amountPaise = rupeesToPaise(payment.payment_amount ?? order.order_amount);
    } else if (
      uppercaseType.includes('PAYMENT_FAILED') ||
      uppercaseType.includes('USER_DROPPED') ||
      payment.payment_status === 'FAILED' ||
      order.order_status === 'EXPIRED'
    ) {
      orderStatus = 'failed';
      amountPaise = rupeesToPaise(payment.payment_amount ?? order.order_amount);
    } else if (uppercaseType.includes('REFUND')) {
      const refundStatus = String(refund.refund_status || '').toUpperCase();
      if (refundStatus === 'SUCCESS' || uppercaseType.includes('SUCCESS')) {
        orderStatus = 'refunded';
        amountPaise = null;
        currency = refund.refund_currency || currency;
      } else if (refundStatus === 'FAILED' || refundStatus === 'CANCELLED') {
        orderStatus = 'failed';
        amountPaise = rupeesToPaise(refund.refund_amount);
      } else {
        throw new PaymentProviderError(
          'UNSUPPORTED_EVENT',
          `Unsupported Cashfree refund state: ${refundStatus || 'unknown'}`,
          202
        );
      }
    } else {
      throw new PaymentProviderError(
        'UNSUPPORTED_EVENT',
        `Unsupported Cashfree event: ${eventType || 'unknown'}`,
        202
      );
    }

    const providerPaymentId =
      payment.cf_payment_id !== undefined && payment.cf_payment_id !== null
        ? String(payment.cf_payment_id)
        : refund.cf_payment_id !== undefined && refund.cf_payment_id !== null
          ? String(refund.cf_payment_id)
          : null;
    const providerRefundId =
      refund.cf_refund_id !== undefined && refund.cf_refund_id !== null
        ? String(refund.cf_refund_id)
        : null;
    const eventId =
      (typeof evt.event_id === 'string' && evt.event_id) ||
      (typeof evt.id === 'string' && evt.id) ||
      (providerRefundId ? `cashfree:refund:${providerRefundId}` : null) ||
      (providerPaymentId ? `cashfree:payment:${providerPaymentId}` : null) ||
      `cashfree:${uppercaseType}:${orderId}:${payloadEventId(rawBody)}`;

    return {
      eventId,
      eventType,
      orderStatus,
      providerOrderId: String(orderId),
      providerPaymentId,
      amountPaise,
      currency,
    };
  }
}

export interface UpiQrConfig {
  vpa: string;
  payeeName: string;
}

export class UpiQrProvider implements PaymentAdapter {
  readonly name = 'upi_qr';
  readonly configured: boolean;
  readonly capabilities = PAYMENT_PROVIDER_CAPABILITIES.upi_qr;

  constructor(private cfg: UpiQrConfig) {
    this.configured = Boolean(
      cfg.vpa && cfg.payeeName && /^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$/.test(cfg.vpa)
    );
  }

  enabledMethods(): EnabledPaymentMethod[] {
    return ['pay_at_venue', 'upi'];
  }

  checkoutConfig() {
    return { provider: 'upi_qr', checkout: 'upi-intent' };
  }

  async createOrder(req: PaymentOrderRequest): Promise<PaymentOrder> {
    if (!this.configured) {
      throw new PaymentProviderError('NOT_CONFIGURED', 'UPI QR is not configured.', 501);
    }
    if (!Number.isSafeInteger(req.amountPaise) || req.amountPaise <= 0) {
      throw new PaymentProviderError('INVALID_REQUEST', 'Invalid UPI QR amount.', 400);
    }
    const { buildUpiQrIntent } = await import('./upi-qr');
    const intent = buildUpiQrIntent({
      bookingId: req.bookingId,
      amountPaise: req.amountPaise,
      merchant: { vpa: this.cfg.vpa, payeeName: this.cfg.payeeName },
    });
    return {
      provider: 'upi_qr',
      providerOrderId: intent.reference,
      checkoutUrl: intent.upiUri,
      amountPaise: intent.amountPaise,
      reference: intent.reference,
      upiUri: intent.upiUri,
    };
  }

  async verifyWebhook(_rawBody: string, _headers: Headers): Promise<PaymentWebhookEvent> {
    throw new PaymentProviderError(
      'UNSUPPORTED',
      'UPI QR has no automatic webhook; a staff member must verify the reference.',
      405
    );
  }
}

export type PaymentProviderName =
  | 'none'
  | 'mock'
  | 'pay_at_venue'
  | 'upi_qr'
  | 'razorpay'
  | 'cashfree';

function configuredRazorpay(): PaymentAdapter {
  const keyId = envValue('RAZORPAY_KEY_ID');
  const keySecret = envValue('RAZORPAY_KEY_SECRET');
  const webhookSecret = envValue('RAZORPAY_WEBHOOK_SECRET');
  const apiBase = envValue('RAZORPAY_API_BASE') || envValue('PAYMENT_PROVIDER_API_BASE');
  if (!keyId || !keySecret || !webhookSecret || !apiBase) return new UnconfiguredProvider();
  return new RazorpayProvider({ keyId, keySecret, webhookSecret, apiBase });
}

function configuredCashfree(): PaymentAdapter {
  const clientId = envValue('CASHFREE_CLIENT_ID');
  const clientSecret = envValue('CASHFREE_CLIENT_SECRET');
  const webhookSecret = envValue('CASHFREE_WEBHOOK_SECRET');
  const apiBase =
    envValue('CASHFREE_API_BASE') ||
    envValue('PAYMENT_PROVIDER_API_BASE') ||
    'https://api.cashfree.com/pg';
  if (!clientId || !clientSecret || !webhookSecret) return new UnconfiguredProvider();
  return new CashfreeProvider({
    clientId,
    clientSecret,
    webhookSecret,
    apiBase,
    apiVersion: envValue('CASHFREE_API_VERSION') || '2023-08-01',
  });
}

function configuredUpiQr(): PaymentAdapter {
  const vpa = envValue('UPI_QR_VPA');
  const payeeName = envValue('UPI_QR_PAYEE_NAME');
  if (!vpa || !payeeName) return new UnconfiguredProvider();
  return new UpiQrProvider({ vpa, payeeName });
}

export function paymentProviderByName(name: string): PaymentAdapter {
  const normalized = (name || '').toLowerCase();
  const mode = process.env.PAYMENT_MODE || 'unconfigured';

  if (normalized === 'pay_at_venue') return new PayAtVenueProvider();
  if (normalized === 'mock') {
    if (mode !== 'mock' || process.env.NODE_ENV === 'production') return new UnconfiguredProvider();
    return new MockProvider();
  }
  if (mode !== 'live') return new UnconfiguredProvider();

  if (normalized === 'razorpay') return configuredRazorpay();
  if (normalized === 'cashfree') return configuredCashfree();
  if (normalized === 'upi_qr') return configuredUpiQr();
  return new UnconfiguredProvider();
}

export function paymentProvider(): PaymentAdapter {
  const mode = process.env.PAYMENT_MODE || 'unconfigured';
  if (mode === 'mock') {
    if (process.env.NODE_ENV === 'production') return new UnconfiguredProvider();
    return new MockProvider();
  }
  if (mode !== 'live') return new UnconfiguredProvider();
  // Online money must never land in a shared platform account. Until the venue
  // merchant-routing flow is implemented, production always fails closed.
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.PAYMENT_ALLOW_PLATFORM_MERCHANT !== 'true'
  ) {
    return new UnconfiguredProvider();
  }

  const provider = (process.env.PAYMENT_PROVIDER || '').trim().toLowerCase();
  if (!provider || provider === 'pay_at_venue') return new UnconfiguredProvider();
  return paymentProviderByName(provider);
}
