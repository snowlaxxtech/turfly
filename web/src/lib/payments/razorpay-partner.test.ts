import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  decryptToken,
  encryptToken,
  OAUTH_CONTEXT_COOKIE_NAME,
  signOAuthState,
  timingSafeEqualString,
  verifyOAuthState,
  verifyOAuthStateDetailed,
  verifyRazorpayHmacSignature,
} from './razorpay-crypto';
import {
  buildRazorpayAuthorizeUrl,
  calculatePayableAmountPaise,
  createSubMerchantCheckoutOrder,
  exchangeRazorpayAuthCode,
  fetchSubMerchantRefund,
  getRazorpayPartnerConfig,
  isRazorpayAppModeMismatchError,
  isRazorpayFatalConnectionError,
  refreshExpiringRazorpayTokens,
  verifyAndSyncSubMerchantPayment,
  verifySubMerchantRazorpayConnection,
} from './razorpay-partner';
import { POST as razorpayWebhookPost } from '@/app/api/webhooks/razorpay/route';

vi.mock('server-only', () => ({}));

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BOOKING_ID = '33333333-3333-4333-8333-333333333333';

interface MockDbState {
  accountRow: Record<string, any> | null;
  expiringRows: Array<Record<string, any>>;
  txRow: Record<string, any> | null;
  pgCredRow: Record<string, any> | null;
  venueRow: Record<string, any> | null;
  ownerMemberRow: Record<string, any> | null;
  duplicateWebhook: boolean;
  upserts: Array<{ table: string; values: Record<string, any> }>;
  inserts: Array<{ table: string; values: Record<string, any> }>;
  updates: Array<{ table: string; values: Record<string, any> }>;
}

const mockDb: MockDbState = {
  accountRow: null,
  expiringRows: [],
  txRow: null,
  pgCredRow: null,
  venueRow: { name: 'Greenlane Turf', public_email: 'owner@greenlane.in' },
  ownerMemberRow: { user_id: USER_ID },
  duplicateWebhook: false,
  upserts: [],
  inserts: [],
  updates: [],
};

function makeQueryBuilder(table: string) {
  let op: 'select' | 'insert' | 'update' | 'upsert' = 'select';
  let payload: Record<string, any> = {};

  const resolveSingle = () => {
    if (table === 'sub_merchant_razorpay_accounts') return { data: mockDb.accountRow, error: null };
    if (table === 'razorpay_upi_transactions') return { data: mockDb.txRow, error: null };
    if (table === 'venue_pg_credentials') return { data: mockDb.pgCredRow, error: null };
    if (table === 'venues') return { data: mockDb.venueRow, error: null };
    if (table === 'venue_members') return { data: mockDb.ownerMemberRow, error: null };
    return { data: null, error: null };
  };

  const resolveList = () => {
    if (table === 'sub_merchant_razorpay_accounts') {
      if (op === 'update') {
        return { data: mockDb.accountRow ? [{ venue_id: VENUE_ID }] : [], error: null };
      }
      return { data: mockDb.expiringRows, error: null };
    }
    return { data: [], error: null };
  };

  const builder: Record<string, any> = {
    select: () => builder,
    eq: () => builder,
    neq: () => builder,
    gt: () => builder,
    lt: () => builder,
    in: () => builder,
    or: () => builder,
    order: () => builder,
    limit: () => builder,
    maybeSingle: async () => resolveSingle(),
    single: async () => resolveSingle(),
    insert: (values: Record<string, any>) => {
      op = 'insert';
      payload = values;
      mockDb.inserts.push({ table, values });
      if (table === 'razorpay_webhook_events' && mockDb.duplicateWebhook) {
        return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate' } });
      }
      return Promise.resolve({ data: values, error: null });
    },
    upsert: (values: Record<string, any>) => {
      op = 'upsert';
      payload = values;
      mockDb.upserts.push({ table, values });
      return Promise.resolve({ data: values, error: null });
    },
    update: (values: Record<string, any>) => {
      op = 'update';
      payload = values;
      mockDb.updates.push({ table, values });
      return builder;
    },
    then: (resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) => {
      const out = op === 'select' || op === 'update' ? resolveList() : { data: payload, error: null };
      return Promise.resolve(out).then(resolve, reject);
    },
  };
  return builder;
}

vi.mock('@/lib/supabase/admin', () => ({
  isServiceRoleConfigured: () => true,
  supabaseAdminClient: () => ({
    from: (table: string) => makeQueryBuilder(table),
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { email: 'owner@greenlane.in' } } }),
      },
    },
  }),
}));

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Razorpay Technology Partner OAuth, Checkout, Fetch Fallbacks & 6 Webhooks', () => {
  const savedEnv = {
    RAZORPAY_CLIENT_ID: process.env.RAZORPAY_CLIENT_ID,
    RAZORPAY_CLIENT_SECRET: process.env.RAZORPAY_CLIENT_SECRET,
    RAZORPAY_REDIRECT_URI: process.env.RAZORPAY_REDIRECT_URI,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
    RAZORPAY_TOKEN_ENCRYPTION_KEY: process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY,
    RAZORPAY_PARTNER_MID: process.env.RAZORPAY_PARTNER_MID,
  };

  beforeEach(() => {
    process.env.RAZORPAY_CLIENT_ID = 'client_test_123';
    process.env.RAZORPAY_CLIENT_SECRET = 'secret_test_456';
    process.env.RAZORPAY_REDIRECT_URI = 'https://bookturfly.in/api/razorpay/oauth/callback';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_partner_secret_987654';
    process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY = TEST_KEY;
    process.env.RAZORPAY_PARTNER_MID = 'TZgIPWMjb7tYTF';

    mockDb.accountRow = {
      venue_id: VENUE_ID,
      razorpay_account_id: 'acc_SubMerchant01',
      access_token_enc: encryptToken('rzp_oauth_access_live_123', TEST_KEY),
      refresh_token_enc: encryptToken('rzp_oauth_refresh_live_456', TEST_KEY),
      public_token: 'rzp_live_oauth_public_789',
      token_expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      status: 'active',
    };
    mockDb.expiringRows = [];
    mockDb.txRow = {
      venue_id: VENUE_ID,
      booking_id: BOOKING_ID,
      amount_paise: 120000,
      razorpay_account_id: 'acc_SubMerchant01',
      razorpay_order_id: 'order_TestOrder01',
      razorpay_payment_id: 'pay_TestPayment01',
    };
    mockDb.pgCredRow = null;
    mockDb.duplicateWebhook = false;
    mockDb.upserts = [];
    mockDb.inserts = [];
    mockDb.updates = [];
  });

  afterEach(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('encrypts and decrypts OAuth tokens with AES-256-GCM and rejects tampering', () => {
    const token = 'rzp_oauth_access_token_secret_123456';
    const enc = encryptToken(token, TEST_KEY);
    expect(enc.startsWith('v1:')).toBe(true);
    expect(enc).not.toContain(token);
    expect(decryptToken(enc, TEST_KEY)).toBe(token);

    const tampered = enc.slice(0, -2) + (enc.endsWith('aa') ? 'bb' : 'aa');
    expect(() => decryptToken(tampered, TEST_KEY)).toThrow();
  });

  it('signs and verifies CSRF-protected OAuth state and rejects expired or forged states', () => {
    const state = signOAuthState(
      { venueId: VENUE_ID, userId: USER_ID, returnTo: '/owner/dashboard' },
      300,
      TEST_KEY
    );
    const verified = verifyOAuthState(state, TEST_KEY);
    expect(verified?.venueId).toBe(VENUE_ID);
    expect(verified?.userId).toBe(USER_ID);

    expect(verifyOAuthState(`${state}x`, TEST_KEY)).toBeNull();

    const expired = signOAuthState(
      { venueId: VENUE_ID, userId: USER_ID, returnTo: '/owner/dashboard' },
      -10,
      TEST_KEY
    );
    expect(verifyOAuthState(expired, TEST_KEY)).toBeNull();
  });

  it('verifies Razorpay webhook HMAC-SHA256 signatures timing-safely', () => {
    const secret = 'whsec_test_secret_987654';
    const rawBody = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_123' } } } });
    const sig = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');

    expect(verifyRazorpayHmacSignature(rawBody, sig, secret)).toBe(true);
    expect(verifyRazorpayHmacSignature(rawBody + ' ', sig, secret)).toBe(false);
    expect(verifyRazorpayHmacSignature(rawBody, sig, 'wrong_secret')).toBe(false);
    expect(verifyRazorpayHmacSignature(rawBody, '', secret)).toBe(false);
  });

  it('builds the official Razorpay Partner OAuth authorize URL with scope=read_write', () => {
    expect(getRazorpayPartnerConfig().configured).toBe(true);
    expect(getRazorpayPartnerConfig().partnerMid).toBe('TZgIPWMjb7tYTF');
    const { url, state } = buildRazorpayAuthorizeUrl({
      venueId: VENUE_ID,
      userId: USER_ID,
      returnTo: `/owner/venues/${VENUE_ID}/payments/setup`,
    });
    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://auth.razorpay.com');
    expect(parsed.pathname).toBe('/authorize');
    expect(parsed.searchParams.get('client_id')).toBe('client_test_123');
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('scope')).toBe('read_write');
    expect(parsed.searchParams.get('state')).toBe(state);
  });

  it('exchanges auth code for access_token, refresh_token & public_token encrypted at rest', async () => {
    const mockFetch = vi.fn(async () =>
      mockJsonResponse({
        access_token: 'rzp_live_access_abc',
        refresh_token: 'rzp_live_refresh_xyz',
        public_token: 'rzp_live_oauth_pub_123',
        razorpay_account_id: 'acc_MerchantLive01',
        expires_in: 7776000,
        scope: 'read_write',
      })
    );

    const res = await exchangeRazorpayAuthCode({
      code: 'auth_code_001',
      venueId: VENUE_ID,
      userId: USER_ID,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.razorpayAccountId).toBe('acc_MerchantLive01');
    expect(res.publicToken).toBe('rzp_live_oauth_pub_123');

    const upsert = mockDb.upserts.find((u) => u.table === 'sub_merchant_razorpay_accounts');
    expect(upsert).toBeDefined();
    expect(upsert?.values.public_token).toBe('rzp_live_oauth_pub_123');
    expect(upsert?.values.scopes).toBe('read_write');
    expect(decryptToken(upsert?.values.access_token_enc, TEST_KEY)).toBe('rzp_live_access_abc');
    expect(decryptToken(upsert?.values.refresh_token_enc, TEST_KEY)).toBe('rzp_live_refresh_xyz');
  });

  it('creates a Standard Checkout order with Bearer token and returns public_token only', async () => {
    mockDb.txRow = null;
    let seenAuth = '';
    const mockFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      seenAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
      return mockJsonResponse({ id: 'order_OAuthCheckout01', amount: 120000, currency: 'INR' });
    });

    const order = await createSubMerchantCheckoutOrder({
      venueId: VENUE_ID,
      amountPaise: 120000,
      receiptId: 'BT-REC-001',
      bookingId: BOOKING_ID,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(seenAuth).toBe('Bearer rzp_oauth_access_live_123');
    expect(order.orderId).toBe('order_OAuthCheckout01');
    expect(order.publicToken).toBe('rzp_live_oauth_public_789');
    expect(JSON.stringify(order)).not.toContain('rzp_oauth_access_live_123');
    const insertedTx = mockDb.inserts.find((i) => i.table === 'razorpay_upi_transactions');
    expect(insertedTx?.values.flow).toBe('standard_checkout');
  });

  it('verifies payment via Fetch Payment API fallback, auto-captures authorized, and confirms booking', async () => {
    const calls: string[] = [];
    const mockFetch = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.endsWith('/capture')) {
        return mockJsonResponse({ id: 'pay_TestPayment01', status: 'captured' });
      }
      return mockJsonResponse({
        id: 'pay_TestPayment01',
        order_id: 'order_TestOrder01',
        amount: 120000,
        currency: 'INR',
        status: 'authorized',
        method: 'upi',
      });
    });

    const res = await verifyAndSyncSubMerchantPayment({
      venueId: VENUE_ID,
      bookingId: BOOKING_ID,
      orderId: 'order_TestOrder01',
      paymentId: 'pay_TestPayment01',
      expectedAmountPaise: 120000,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.verified).toBe(true);
    expect(res.status).toBe('captured');
    expect(calls.some((u) => u.includes('/payments/pay_TestPayment01/capture'))).toBe(true);
    const bookingUpdate = mockDb.updates.find((u) => u.table === 'bookings');
    expect(bookingUpdate?.values.status).toBe('confirmed');
    expect(bookingUpdate?.values.payment_status).toBe('paid');
  });

  it('fetches refund status via Fetch Refund API fallback and marks booking refunded', async () => {
    const mockFetch = vi.fn(async () =>
      mockJsonResponse({
        id: 'rfnd_TestRefund01',
        payment_id: 'pay_TestPayment01',
        amount: 120000,
        currency: 'INR',
        status: 'processed',
        speed_processed: 'normal',
      })
    );

    const res = await fetchSubMerchantRefund({
      venueId: VENUE_ID,
      refundId: 'rfnd_TestRefund01',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.status).toBe('processed');
    const refundUpsert = mockDb.upserts.find((u) => u.table === 'razorpay_refunds');
    expect(refundUpsert?.values.status).toBe('processed');
    const bookingUpdate = mockDb.updates.find((u) => u.table === 'bookings');
    expect(bookingUpdate?.values.payment_status).toBe('refunded');
  });

  it('proactively refreshes expiring 90-day OAuth tokens and alerts owner on failure', async () => {
    mockDb.expiringRows = [
      {
        venue_id: VENUE_ID,
        razorpay_account_id: 'acc_ExpiringOK',
        refresh_token_enc: encryptToken('ref_ok_1', TEST_KEY),
        public_token: 'pub_old_1',
        token_expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      },
      {
        venue_id: '44444444-4444-4444-8444-444444444444',
        razorpay_account_id: 'acc_ExpiringFail',
        refresh_token_enc: encryptToken('ref_fail_2', TEST_KEY),
        public_token: 'pub_old_2',
        token_expires_at: new Date(Date.now() + 2 * 86_400_000).toISOString(),
      },
    ];

    const emails: Array<{ to: string; subject: string }> = [];
    let idx = 0;
    const mockFetch = vi.fn(async () => {
      idx += 1;
      if (idx === 1) {
        return mockJsonResponse({
          access_token: 'new_access_1',
          refresh_token: 'new_refresh_1',
          public_token: 'new_pub_1',
          expires_in: 7776000,
        });
      }
      return mockJsonResponse({ error_description: 'invalid_grant' }, 400);
    });

    const summary = await refreshExpiringRazorpayTokens({
      refreshWithinDays: 14,
      fetchImpl: mockFetch as unknown as typeof fetch,
      sendEmailImpl: async (msg) => {
        emails.push({ to: msg.to, subject: msg.subject });
        return { sent: true, configured: true, provider: 'resend' };
      },
    });

    expect(summary.scanned).toBe(2);
    expect(summary.refreshed).toBe(1);
    expect(summary.failed).toBe(1);
    expect(emails.length).toBe(1);
    expect(emails[0].subject).toContain('Reconnect Razorpay');
  });

  it('handles all 6 required Razorpay Technology Partner webhooks with HMAC verification & idempotency', async () => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const sendSignedWebhook = async (payload: Record<string, unknown>, eventId: string) => {
      const raw = JSON.stringify(payload);
      const sig = createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
      const req = new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': sig,
          'x-razorpay-event-id': eventId,
        },
        body: raw,
      });
      return razorpayWebhookPost(req);
    };

    // 1. payment.authorized
    const r1 = await sendSignedWebhook(
      {
        event: 'payment.authorized',
        account_id: 'acc_SubMerchant01',
        payload: { payment: { entity: { id: 'pay_Auth01', order_id: 'order_TestOrder01' } } },
      },
      'evt_1'
    );
    expect(r1.status).toBe(200);

    // 2. payment.captured
    const r2 = await sendSignedWebhook(
      {
        event: 'payment.captured',
        account_id: 'acc_SubMerchant01',
        payload: { payment: { entity: { id: 'pay_Cap01', order_id: 'order_TestOrder01' } } },
      },
      'evt_2'
    );
    expect(r2.status).toBe(200);
    expect(mockDb.updates.some((u) => u.table === 'bookings' && u.values.payment_status === 'paid')).toBe(true);

    // 3. payment.failed
    const r3 = await sendSignedWebhook(
      {
        event: 'payment.failed',
        account_id: 'acc_SubMerchant01',
        payload: { payment: { entity: { id: 'pay_Fail01', order_id: 'order_TestOrder01' } } },
      },
      'evt_3'
    );
    expect(r3.status).toBe(200);

    // 4. refund.processed
    const r4 = await sendSignedWebhook(
      {
        event: 'refund.processed',
        account_id: 'acc_SubMerchant01',
        payload: {
          refund: { entity: { id: 'rfnd_Proc01', payment_id: 'pay_TestPayment01', amount: 120000 } },
        },
      },
      'evt_4'
    );
    expect(r4.status).toBe(200);
    expect(mockDb.upserts.some((u) => u.table === 'razorpay_refunds' && u.values.status === 'processed')).toBe(true);

    // 5. refund.failed
    const r5 = await sendSignedWebhook(
      {
        event: 'refund.failed',
        account_id: 'acc_SubMerchant01',
        payload: {
          refund: {
            entity: {
              id: 'rfnd_Fail01',
              payment_id: 'pay_TestPayment01',
              amount: 120000,
              error_description: 'Customer bank account closed',
            },
          },
        },
      },
      'evt_5'
    );
    expect(r5.status).toBe(200);
    expect(mockDb.upserts.some((u) => u.table === 'razorpay_refunds' && u.values.status === 'failed')).toBe(true);

    // 6. account.app.authorization_revoked
    const r6 = await sendSignedWebhook(
      {
        event: 'account.app.authorization_revoked',
        account_id: 'acc_SubMerchant01',
        contains: [],
        created_at: 1700000000,
      },
      'evt_6'
    );
    expect(r6.status).toBe(200);
    expect(mockDb.updates.some((u) => u.table === 'sub_merchant_razorpay_accounts' && u.values.status === 'revoked')).toBe(true);
    expect(mockDb.updates.some((u) => u.table === 'venues' && u.values.payment_policy === 'pay_at_venue')).toBe(true);

    // Duplicate delivery returns 200 duplicate: true without reprocessing
    mockDb.duplicateWebhook = true;
    const dup = await sendSignedWebhook(
      { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_Cap01' } } } },
      'evt_2'
    );
    expect(dup.status).toBe(200);
    expect(await dup.json()).toEqual({ ok: true, duplicate: true });
  });

  it('supports compact 32-char hex OAuth nonce + signed context cookie verification and expiry detail', () => {
    const nonce = '0123456789abcdef0123456789abcdef';
    const cookieVal = signOAuthState(
      { venueId: VENUE_ID, userId: USER_ID, returnTo: `/owner/venues/${VENUE_ID}/payments/setup`, nonce },
      900,
      TEST_KEY
    );
    const { url, state } = buildRazorpayAuthorizeUrl({
      venueId: VENUE_ID,
      userId: USER_ID,
      returnTo: `/owner/venues/${VENUE_ID}/payments/setup`,
      stateOverride: nonce,
    });

    expect(OAUTH_CONTEXT_COOKIE_NAME).toBe('bt_rzp_oauth_ctx');
    expect(state).toBe(nonce);
    expect(new URL(url).searchParams.get('state')).toBe(nonce);

    const parsed = verifyOAuthStateDetailed(cookieVal, TEST_KEY);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(timingSafeEqualString(state, parsed.payload.nonce)).toBe(true);
      expect(parsed.payload.venueId).toBe(VENUE_ID);
    }

    const expired = signOAuthState(
      { venueId: VENUE_ID, userId: USER_ID, returnTo: '/owner/dashboard', nonce },
      -10,
      TEST_KEY
    );
    const expiredCheck = verifyOAuthStateDetailed(expired, TEST_KEY);
    expect(expiredCheck).toEqual({ ok: false, reason: 'expired' });
  });

  it('calculates full and 30-40% advance booking amounts in paise', () => {
    expect(calculatePayableAmountPaise(120000, 'full_online')).toBe(120000);
    expect(calculatePayableAmountPaise(120000, 'advance_online', 30)).toBe(36000);
    expect(calculatePayableAmountPaise(120000, 'advance_online', 40)).toBe(48000);
    expect(calculatePayableAmountPaise(100000, 'advance_online', null)).toBe(35000);
  });

  it('detects Razorpay App mode vs Request Mode mismatch during connection verification', async () => {
    const mismatchFetch = vi.fn(async () =>
      mockJsonResponse(
        {
          error: {
            code: 'BAD_REQUEST_ERROR',
            description: 'Mismatch in App mode and Request Mode',
          },
        },
        400
      )
    );

    const check = await verifySubMerchantRazorpayConnection({
      venueId: VENUE_ID,
      fetchImpl: mismatchFetch as unknown as typeof fetch,
    });

    expect(check.ok).toBe(false);
    expect(check.code).toBe('APP_MODE_MISMATCH');
    expect(check.message).toContain('Production OAuth Client ID');
    expect(
      mockDb.updates.some(
        (u) =>
          u.table === 'sub_merchant_razorpay_accounts' &&
          String(u.values.last_refresh_error || '').includes('Mismatch in App mode')
      )
    ).toBe(true);

    const err = new Error('Mismatch in App mode and Request Mode');
    expect(isRazorpayAppModeMismatchError(err)).toBe(true);
    expect(isRazorpayFatalConnectionError(err)).toBe(true);
  });
});
