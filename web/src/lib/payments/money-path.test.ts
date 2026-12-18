import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildConsecutiveSlotSelection, type SelectableSlot } from '@/lib/booking/selection';
import {
  computePhonePeV2WebhookHash,
  encryptMerchantSecret,
  generatePaytmSignature,
  serializePaytmFormParams,
} from '@/lib/payments/merchant-gateways/crypto';
import {
  createVenueSlotPayment,
  evaluateHoldReconciliation,
  pollVenueSlotPaymentStatus,
  shouldPollPendingHold,
} from '@/lib/payments/merchant-gateways/router';
import { MerchantGatewayError } from '@/lib/payments/merchant-gateways/types';
import type { EmailMessage } from '@/lib/notifications/email';
import { POST as phonePeWebhookPost } from '@/app/api/webhooks/phonepe/[venueId]/route';
import { POST as phonePePartnerWebhookPost } from '@/app/api/webhooks/phonepe/route';
import { POST as paytmWebhookPost } from '@/app/api/webhooks/paytm/[venueId]/route';

vi.mock('server-only', () => ({}));

const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const BOOKING_ID = '22222222-2222-4222-8222-222222222222';
const ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const PHONEPE_SALT_KEY = '099eb0cd-02cf-4e2a-8aca-3e6c6aff0399';
const PAYTM_MERCHANT_KEY = '1234567890abcdef';

interface MockDbState {
  credentialRow: Record<string, unknown> | null;
  txRow: Record<string, unknown> | null;
  venueRow: Record<string, unknown> | null;
  ownerMemberRow: Record<string, unknown> | null;
  webhookDuplicate: boolean;
  updates: Array<{ table: string; values: Record<string, unknown> }>;
  inserts: Array<{ table: string; values: Record<string, unknown> }>;
}

const mockDb: MockDbState = {
  credentialRow: null,
  txRow: null,
  venueRow: { name: 'Greenlane Turf', public_email: 'owner@greenlane.in' },
  ownerMemberRow: null,
  webhookDuplicate: false,
  updates: [],
  inserts: [],
};

function createFakeAdminClient() {
  return {
    from(table: string) {
      let mode: 'select' | 'update' | 'insert' = 'select';
      let pendingPayload: Record<string, unknown> | null = null;

      const chain = {
        select() {
          return chain;
        },
        update(values: Record<string, unknown>) {
          mode = 'update';
          pendingPayload = values;
          mockDb.updates.push({ table, values });
          return chain;
        },
        insert(values: Record<string, unknown>) {
          mode = 'insert';
          pendingPayload = values;
          mockDb.inserts.push({ table, values });
          if (table === 'venue_pg_webhook_events' && mockDb.webhookDuplicate) {
            return Promise.resolve({
              data: null,
              error: { code: '23505', message: 'duplicate key value' },
            });
          }
          return Promise.resolve({ data: values, error: null });
        },
        eq() {
          return chain;
        },
        neq() {
          return chain;
        },
        gt() {
          return chain;
        },
        lt() {
          return chain;
        },
        in() {
          return chain;
        },
        or() {
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        maybeSingle() {
          if (mode === 'update') {
            if (table === 'venue_pg_transactions') {
              return Promise.resolve({
                data: { booking_id: BOOKING_ID, ...(pendingPayload ?? {}) },
                error: null,
              });
            }
            if (table === 'bookings') {
              return Promise.resolve({ data: { id: BOOKING_ID }, error: null });
            }
            return Promise.resolve({ data: { id: VENUE_ID }, error: null });
          }

          if (table === 'venue_pg_credentials') {
            return Promise.resolve({ data: mockDb.credentialRow, error: null });
          }
          if (table === 'venue_pg_transactions') {
            return Promise.resolve({ data: mockDb.txRow, error: null });
          }
          if (table === 'venues') {
            return Promise.resolve({ data: mockDb.venueRow, error: null });
          }
          if (table === 'venue_members') {
            return Promise.resolve({ data: mockDb.ownerMemberRow, error: null });
          }
          return Promise.resolve({ data: null, error: null });
        },
        then(resolve: (value: { data: unknown; error: null }) => void) {
          resolve({ data: null, error: null });
        },
      };

      return chain;
    },
    auth: {
      admin: {
        getUserById: vi.fn(async () => ({ data: { user: { email: 'owner@greenlane.in' } }, error: null })),
      },
    },
  };
}

vi.mock('@/lib/supabase/admin', () => ({
  isServiceRoleConfigured: () => true,
  supabaseAdminClient: () => createFakeAdminClient(),
}));

function makePhonePeCredRow() {
  return {
    venue_id: VENUE_ID,
    provider: 'PHONEPE',
    merchant_id: 'M22TURFLY01',
    secret_key_encrypted: encryptMerchantSecret(PHONEPE_SALT_KEY, ENC_KEY),
    salt_index: '1',
    environment: 'production',
    is_verified: true,
  };
}

function makePaytmCredRow() {
  return {
    venue_id: VENUE_ID,
    provider: 'PAYTM',
    merchant_id: 'TURFLY1234567890',
    secret_key_encrypted: encryptMerchantSecret(PAYTM_MERCHANT_KEY, ENC_KEY),
    salt_index: '1',
    environment: 'production',
    is_verified: true,
  };
}

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('BookTurfly Money Path (5 production reliability invariants)', () => {
  beforeEach(() => {
    process.env.RAZORPAY_TOKEN_ENCRYPTION_KEY = ENC_KEY;
    process.env.DIRECT_MERCHANT_PG_ENABLED = 'true';
    mockDb.credentialRow = makePhonePeCredRow();
    mockDb.txRow = null;
    mockDb.venueRow = { name: 'Greenlane Turf', public_email: 'owner@greenlane.in' };
    mockDb.ownerMemberRow = null;
    mockDb.webhookDuplicate = false;
    mockDb.updates = [];
    mockDb.inserts = [];
  });

  it('1. Locking an open slot succeeds and Postgres GiST exclusion constraints are declared in migrations', () => {
    const fridaySlots: SelectableSlot[] = [
      { slot_id: 's19', start_time: '19:00', end_time: '20:00', duration_minutes: 60, price_paise: 120000, status: 'available' },
      { slot_id: 's20', start_time: '20:00', end_time: '21:00', duration_minutes: 60, price_paise: 150000, status: 'available' },
    ];

    const locked = buildConsecutiveSlotSelection(fridaySlots, 's20', 's20');
    expect(locked.ok).toBe(true);
    if (locked.ok) {
      expect(locked.selection.start_time).toBe('20:00');
      expect(locked.selection.end_time).toBe('21:00');
      expect(locked.selection.total_paise).toBe(150000);
    }

    const migrationsDir = path.resolve(process.cwd(), '..', 'supabase', 'migrations');
    const initialSql = readFileSync(path.join(migrationsDir, '20250101000000_initial_schema.sql'), 'utf8');
    const holdsSql = readFileSync(path.join(migrationsDir, '20260201000000_platform_entitlements.sql'), 'utf8');
    const pgCronSql = readFileSync(path.join(migrationsDir, '20260402000000_pg_cron_hold_expiry.sql'), 'utf8');

    expect(initialSql).toContain('exclude_overlapping_court_bookings');
    expect(initialSql).toContain('EXCLUDE USING gist');
    expect(initialSql).toContain("WHERE (status IN ('confirmed', 'held', 'pending_payment'))");
    expect(holdsSql).toContain('EXCLUDE USING gist');
    expect(pgCronSql).toContain('idx_bookings_active_court_window');
    expect(pgCronSql).toContain('expire_stale_booking_holds');
    expect(pgCronSql).toContain("'* * * * *'");
  });

  it('2. Locking an already-held or already-booked slot fails cleanly', () => {
    const slots: SelectableSlot[] = [
      { slot_id: 's19', start_time: '19:00', end_time: '20:00', duration_minutes: 60, price_paise: 120000, status: 'held' },
      { slot_id: 's20', start_time: '20:00', end_time: '21:00', duration_minutes: 60, price_paise: 150000, status: 'booked' },
    ];

    expect(buildConsecutiveSlotSelection(slots, 's19', 's19')).toEqual({ ok: false, reason: 'unavailable' });
    expect(buildConsecutiveSlotSelection(slots, 's20', 's20')).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('3. Expired 5-minute holds release automatically after status check, while late captured payments still confirm', async () => {
    const now = Date.now();
    // Under 2 minutes old and not expired -> do not hammer gateway status API yet
    expect(
      shouldPollPendingHold({
        createdAtMs: now - 45_000,
        expiresAtMs: now + 9 * 60_000,
        nowMs: now,
      })
    ).toBe(false);
    // Older than 2 minutes -> poll gateway status API
    expect(
      shouldPollPendingHold({
        createdAtMs: now - 3 * 60_000,
        expiresAtMs: now + 7 * 60_000,
        nowMs: now,
      })
    ).toBe(true);
    // Late capture after expiry must still confirm booking!
    expect(
      evaluateHoldReconciliation({
        providerStatus: 'captured',
        expiresAtMs: now - 30_000,
        nowMs: now,
      })
    ).toBe('confirm_booking');
    // Unpaid past expiry releases the hold
    expect(
      evaluateHoldReconciliation({
        providerStatus: 'pending',
        expiresAtMs: now - 5_000,
        nowMs: now,
      })
    ).toBe('release_expired');

    // End-to-end poll of an expired unpaid transaction releases the booking slot
    mockDb.txRow = {
      venue_id: VENUE_ID,
      booking_id: BOOKING_ID,
      provider: 'PHONEPE',
      merchant_transaction_id: 'BT_EXPIRED_1',
      provider_transaction_id: null,
      amount_paise: 150000,
      currency: 'INR',
      status: 'created',
      created_at: new Date(now - 11 * 60_000).toISOString(),
      expires_at: new Date(now - 60_000).toISOString(),
    };

    const pendingFetch = vi.fn(async () =>
      mockJsonResponse({ success: true, code: 'PAYMENT_PENDING', data: { paymentState: 'PENDING' } })
    );

    const expiredRes = await pollVenueSlotPaymentStatus('BT_EXPIRED_1', pendingFetch as unknown as typeof fetch);
    expect(expiredRes?.status).toBe('expired');
    expect(expiredRes?.releasedBooking).toBe(true);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'expired' && u.values.payment_status === 'failed'
      )
    ).toBe(true);

    // Late capture on an expired transaction STILL confirms the booking
    mockDb.updates = [];
    const capturedFetch = vi.fn(async () =>
      mockJsonResponse({
        success: true,
        code: 'PAYMENT_SUCCESS',
        data: { providerReferenceId: 'UTR999', amount: 150000, paymentState: 'COMPLETED' },
      })
    );

    const latePaidRes = await pollVenueSlotPaymentStatus('BT_EXPIRED_1', capturedFetch as unknown as typeof fetch);
    expect(latePaidRes?.status).toBe('captured');
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);
  });

  it('4. Valid PhonePe and Paytm webhooks flip HELD -> CONFIRMED idempotently', async () => {
    // PhonePe valid callback
    const ppPayload = {
      success: true,
      code: 'PAYMENT_SUCCESS',
      data: {
        merchantId: 'M22TURFLY01',
        merchantTransactionId: 'BT_PP_OK_1',
        providerReferenceId: 'T2612018888',
        amount: 150000,
        state: 'COMPLETED',
      },
    };
    const base64Response = Buffer.from(JSON.stringify(ppPayload), 'utf8').toString('base64');
    const validXVerify =
      createHash('sha256').update(`${base64Response}${PHONEPE_SALT_KEY}`, 'utf8').digest('hex') + '###1';

    const ppRes = await phonePeWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-verify': validXVerify },
        body: JSON.stringify({ response: base64Response }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(ppRes.status).toBe(200);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);

    // Duplicate replay is idempotent
    mockDb.updates = [];
    mockDb.webhookDuplicate = true;
    const dupRes = await phonePeWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-verify': validXVerify },
        body: JSON.stringify({ response: base64Response }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(dupRes.status).toBe(200);
    expect(await dupRes.json()).toEqual({ ok: true, duplicate: true });
    expect(mockDb.updates.filter((u) => u.table === 'bookings')).toHaveLength(0);

    // Paytm valid callback
    mockDb.webhookDuplicate = false;
    mockDb.credentialRow = makePaytmCredRow();
    mockDb.updates = [];
    const formFields: Record<string, string> = {
      MID: 'TURFLY1234567890',
      ORDERID: 'BT_PAYTM_OK_1',
      TXNID: 'PTM_987654',
      STATUS: 'TXN_SUCCESS',
      RESPCODE: '01',
    };
    const checksum = generatePaytmSignature(serializePaytmFormParams(formFields), PAYTM_MERCHANT_KEY);
    const formBody = new URLSearchParams({ ...formFields, CHECKSUMHASH: checksum }).toString();

    const ptmRes = await paytmWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/paytm/${VENUE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody,
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(ptmRes.status).toBe(200);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);
  });

  it('5. Invalid webhook signatures are rejected (401) and broken API keys auto-fallback to Pay at Venue', async () => {
    // 5a. Invalid PhonePe signature -> 401
    const base64 = Buffer.from(JSON.stringify({ code: 'PAYMENT_SUCCESS', data: { merchantTransactionId: 'BT_BAD' } }), 'utf8').toString('base64');
    const badPpRes = await phonePeWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-verify': '0'.repeat(64) + '###1' },
        body: JSON.stringify({ response: base64 }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(badPpRes.status).toBe(401);

    // 5b. Invalid Paytm signature -> 401
    mockDb.credentialRow = makePaytmCredRow();
    const badPtmRes = await paytmWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/paytm/${VENUE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          MID: 'TURFLY1234567890',
          ORDERID: 'BT_BAD_PTM',
          STATUS: 'TXN_SUCCESS',
          CHECKSUMHASH: 'tampered-checksum',
        }).toString(),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(badPtmRes.status).toBe(401);
    expect(mockDb.updates.filter((u) => u.table === 'bookings')).toHaveLength(0);

    // 5c. Owner resets PhonePe Salt Key -> auto-fallback to Pay at Venue + owner alert email
    mockDb.credentialRow = makePhonePeCredRow();
    const sendEmailMock = vi.fn(async (msg: EmailMessage) => {
      void msg;
      return { configured: true, sent: true, provider: 'resend' };
    });
    const failingPhonePeFetch = vi.fn(async () =>
      mockJsonResponse({ success: false, code: 'UNAUTHORIZED', message: 'Invalid Salt Key checksum' }, 401)
    );

    let thrown: unknown = null;
    try {
      await createVenueSlotPayment({
        venueId: VENUE_ID,
        bookingId: BOOKING_ID,
        amountPaise: 150000,
        description: 'Friday 8 PM Turf Slot',
        internalOrderId: 'BT-FRI-8PM',
        fetchImpl: failingPhonePeFetch as unknown as typeof fetch,
        sendEmailImpl: sendEmailMock,
      });
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(MerchantGatewayError);
    const gwErr = thrown as MerchantGatewayError;
    expect(gwErr.code).toBe('gateway_fallback_pay_at_venue');
    expect(gwErr.status).toBe(422);
    expect(gwErr.meta?.fallback_to_pay_at_venue).toBe(true);
    expect(gwErr.meta?.booking_confirmed_pay_at_venue).toBe(true);

    // Venue auto-switched to pay_at_venue and broken gateway marked unverified
    expect(
      mockDb.updates.some(
        (u) => u.table === 'venue_pg_credentials' && u.values.is_verified === false
      )
    ).toBe(true);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'venues' && u.values.payment_policy === 'pay_at_venue' && u.values.pg_is_verified === false
      )
    ).toBe(true);
    // In-flight booking confirmed cleanly as pay_at_venue
    expect(
      mockDb.updates.some(
        (u) =>
          u.table === 'bookings' &&
          u.values.status === 'confirmed' &&
          u.values.payment_method === 'pay_at_venue' &&
          u.values.payment_status === 'pay_at_venue'
      )
    ).toBe(true);
    // Audit log recorded and owner alert email sent
    expect(
      mockDb.inserts.some(
        (i) => i.table === 'audit_logs' && i.values.action === 'venue.pg_auto_fallback_pay_at_venue'
      )
    ).toBe(true);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock.mock.calls[0]?.[0]?.to).toBe('owner@greenlane.in');
  });

  it('6. PhonePe PG v2 checkout.order.completed webhooks verify SHA256(username:password), block tampering, and support Partner master webhooks', async () => {
    const whUser = 'bt_pp_greenlane';
    const whPass = 'btwh_super_secret_v2_password';
    mockDb.credentialRow = {
      venue_id: VENUE_ID,
      provider: 'PHONEPE',
      merchant_id: 'M22TURFLYV2',
      client_id: 'SU2612CLIENT',
      client_version: '1',
      onboarding_mode: 'direct_oauth',
      checkout_flow: 'standard_v2',
      secret_key_encrypted: encryptMerchantSecret('client_secret_v2_value', ENC_KEY),
      webhook_username: whUser,
      webhook_password_encrypted: encryptMerchantSecret(whPass, ENC_KEY),
      salt_index: '1',
      environment: 'production',
      is_verified: true,
    };
    mockDb.txRow = {
      venue_id: VENUE_ID,
      booking_id: BOOKING_ID,
      provider: 'PHONEPE',
      merchant_transaction_id: 'BT_V2_OK_99',
      amount_paise: 140000,
    };

    const v2Body = {
      event: 'checkout.order.completed',
      payload: {
        orderId: 'OMO2612160099',
        merchantId: 'M22TURFLYV2',
        merchantOrderId: 'BT_V2_OK_99',
        state: 'COMPLETED',
        amount: 140000,
        metaInfo: { udf1: VENUE_ID, udf2: BOOKING_ID },
        paymentDetails: [
          {
            paymentMode: 'UPI_QR',
            transactionId: 'OM2612168888',
            amount: 140000,
            state: 'COMPLETED',
          },
        ],
      },
    };

    // Wrong Authorization hash -> 401
    const unauthRes = await phonePeWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authorization: computePhonePeV2WebhookHash(whUser, 'wrong_password'),
        },
        body: JSON.stringify(v2Body),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(unauthRes.status).toBe(401);
    expect(mockDb.updates.filter((u) => u.table === 'bookings')).toHaveLength(0);

    // Valid Authorization hash -> 200 & booking confirmed
    const validAuth = computePhonePeV2WebhookHash(whUser, whPass);
    const okRes = await phonePeWebhookPost(
      new Request(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authorization: validAuth,
        },
        body: JSON.stringify(v2Body),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(okRes.status).toBe(200);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);

    // Master Partner Webhook (/api/webhooks/phonepe)
    process.env.PHONEPE_WEBHOOK_USERNAME = 'bt_partner_master';
    process.env.PHONEPE_WEBHOOK_PASSWORD = 'partner_master_wh_secret_123';
    mockDb.updates = [];

    const partnerRes = await phonePePartnerWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/phonepe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authorization: computePhonePeV2WebhookHash('bt_partner_master', 'partner_master_wh_secret_123'),
        },
        body: JSON.stringify(v2Body),
      })
    );
    expect(partnerRes.status).toBe(200);
    expect(
      mockDb.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);

    delete process.env.PHONEPE_WEBHOOK_USERNAME;
    delete process.env.PHONEPE_WEBHOOK_PASSWORD;
  });
});
