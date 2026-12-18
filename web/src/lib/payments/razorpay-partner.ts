import 'server-only';
import { resolveAppUrl } from '@/lib/app-url';
import { structuredLog } from '@/lib/analytics/logger';
import { sendTransactionalEmail, type EmailMessage, type EmailResult } from '@/lib/notifications/email';
import { supabaseAdminClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { decryptToken, encryptToken, signOAuthState } from './razorpay-crypto';

export const RAZORPAY_AUTH_BASE = (process.env.RAZORPAY_AUTH_BASE || 'https://auth.razorpay.com').replace(/\/+$/, '');
export const RAZORPAY_API_BASE = (process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com/v1').replace(/\/+$/, '');
export const MIN_QR_CLOSE_BY_MINUTES = 15;
export const MAX_QR_CLOSE_BY_MINUTES = 1440;
export const RAZORPAY_TOKEN_TTL_FALLBACK_SEC = 7_776_000; // 90 days per Razorpay Technology Partner OAuth spec
const TOKEN_REFRESH_BUFFER_MS = 120_000;
const SAFE_RZP_ID_RE = /^[A-Za-z0-9_]{4,80}$/;

export class RazorpayPartnerError extends Error {
  constructor(
    public readonly code:
      | 'NOT_CONFIGURED'
      | 'ACCOUNT_NOT_CONNECTED'
      | 'ACCOUNT_REVOKED'
      | 'TOKEN_REFRESH_FAILED'
      | 'INVALID_REQUEST'
      | 'PROVIDER_ERROR',
    message: string,
    public readonly status = 500
  ) {
    super(message);
    this.name = 'RazorpayPartnerError';
  }
}

export interface RazorpayPartnerConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  webhookSecret: string;
  partnerMid: string;
  oauthMode: 'live' | 'test' | null;
  configured: boolean;
}

export function isSafeRazorpayId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_RZP_ID_RE.test(value);
}

function resolveRedirectUri(env: Record<string, string | undefined>): string {
  const raw = (
    env.RAZORPAY_REDIRECT_URI ||
    env.RAZORPAY_REDIRECT_URL ||
    env.RAZORPAY_TESTWEBHOOK_URL ||
    ''
  ).trim();

  if (raw) {
    const candidates = raw
      .split(',')
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
      const isProd = env.NODE_ENV === 'production';
      const preferred = candidates.find((u) =>
        isProd ? u.startsWith('https://') && !u.includes('localhost') : u.includes('localhost')
      );
      return preferred || candidates[0];
    }
  }

  const appUrl = (env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    return `${appUrl}/api/razorpay/oauth/callback`;
  }
  return '';
}

export function getRazorpayPartnerConfig(
  env: Record<string, string | undefined> = process.env
): RazorpayPartnerConfig {
  const clientId = (env.RAZORPAY_CLIENT_ID || '').trim();
  const clientSecret = (env.RAZORPAY_CLIENT_SECRET || '').trim();
  const redirectUri = resolveRedirectUri(env);
  const webhookSecret = (env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const partnerMid = (env.RAZORPAY_PARTNER_MID || '').trim();
  const rawMode = (env.RAZORPAY_OAUTH_MODE || '').trim().toLowerCase();
  const oauthMode: 'live' | 'test' | null =
    rawMode === 'live' ? 'live' : rawMode === 'test' ? 'test' : null;
  return {
    clientId,
    clientSecret,
    redirectUri,
    webhookSecret,
    partnerMid,
    oauthMode,
    configured: Boolean(clientId && clientSecret && redirectUri),
  };
}

export function isRazorpayAppModeMismatchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  return msg.includes('mismatch in app mode and request mode');
}

export function isRazorpayFatalConnectionError(err: unknown): boolean {
  if (isRazorpayAppModeMismatchError(err)) return true;
  if (err instanceof RazorpayPartnerError) {
    if (
      err.code === 'NOT_CONFIGURED' ||
      err.code === 'ACCOUNT_NOT_CONNECTED' ||
      err.code === 'ACCOUNT_REVOKED' ||
      err.code === 'TOKEN_REFRESH_FAILED'
    ) {
      return true;
    }
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('authentication failed') ||
    msg.includes('invalid oauth') ||
    msg.includes('token expired') ||
    msg.includes('access token')
  );
}

/**
 * Computes the server-authoritative amount to collect online (full or 30-40% advance).
 */
export function calculatePayableAmountPaise(
  totalAmountPaise: number,
  paymentPolicy: 'pay_at_venue' | 'full_online' | 'advance_online',
  advancePercent?: number | null
): number {
  if (!Number.isSafeInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Invalid booking amount', 400);
  }
  if (paymentPolicy === 'advance_online') {
    const pct =
      typeof advancePercent === 'number' && advancePercent >= 10 && advancePercent <= 90
        ? advancePercent
        : 35;
    return Math.max(100, Math.ceil((totalAmountPaise * pct) / 100));
  }
  return totalAmountPaise;
}

/**
 * Builds the Razorpay Technology Partner OAuth 2.0 authorization URL.
 * Always requests `scope=read_write` so BookTurfly can create orders/payments,
 * issue refunds, and query Fetch Payment / Fetch Refund fallback APIs.
 */
export function buildRazorpayAuthorizeUrl(params: {
  venueId: string;
  userId: string;
  returnTo: string;
  stateOverride?: string;
}): { url: string; state: string } {
  const cfg = getRazorpayPartnerConfig();
  if (!cfg.configured) {
    throw new RazorpayPartnerError(
      'NOT_CONFIGURED',
      'Razorpay Partner OAuth is not configured on this environment yet.',
      501
    );
  }
  const state =
    params.stateOverride ||
    signOAuthState({
      venueId: params.venueId,
      userId: params.userId,
      returnTo: params.returnTo,
    });
  const url = new URL(`${RAZORPAY_AUTH_BASE}/authorize`);
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('redirect_uri', cfg.redirectUri);
  url.searchParams.set('scope', 'read_write');
  url.searchParams.set('state', state);
  return { url: url.toString(), state };
}

interface RazorpayTokenResponse {
  access_token?: string;
  refresh_token?: string;
  public_token?: string;
  token_type?: string;
  expires_in?: number;
  razorpay_account_id?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

function sanitizeRazorpayError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const err = (payload as Record<string, any>).error;
    if (err && typeof err === 'object' && typeof err.description === 'string') {
      return err.description.slice(0, 180);
    }
    const desc = (payload as Record<string, any>).error_description;
    if (typeof desc === 'string' && desc.trim()) {
      return desc.trim().slice(0, 180);
    }
  }
  return fallback;
}

async function resolveOwnerEmailForVenue(venueId: string): Promise<{ venueName: string; email: string }> {
  const admin = supabaseAdminClient();
  const [{ data: venueRow }, { data: ownerMember }] = await Promise.all([
    admin.from('venues').select('name, public_email').eq('id', venueId).maybeSingle(),
    admin
      .from('venue_members')
      .select('user_id')
      .eq('venue_id', venueId)
      .eq('role', 'owner')
      .limit(1)
      .maybeSingle(),
  ]);

  let email =
    typeof (venueRow as { public_email?: string | null } | null)?.public_email === 'string'
      ? (venueRow as { public_email?: string | null }).public_email!.trim()
      : '';

  const ownerUserId = (ownerMember as { user_id?: string | null } | null)?.user_id;
  if (!email && ownerUserId) {
    const userRes = await admin.auth.admin.getUserById(ownerUserId).catch(() => null);
    email = userRes?.data?.user?.email?.trim() || '';
  }

  return {
    venueName: (venueRow as { name?: string | null } | null)?.name || 'your turf',
    email,
  };
}

/**
 * Exchanges an OAuth authorization code for sub-merchant access_token,
 * refresh_token, and public_token, encrypting secret tokens at rest (AES-256-GCM).
 */
export async function exchangeRazorpayAuthCode(params: {
  code: string;
  venueId: string;
  userId: string;
  fetchImpl?: typeof fetch;
}): Promise<{ razorpayAccountId: string; publicToken: string | null; expiresAt: string }> {
  const cfg = getRazorpayPartnerConfig();
  if (!cfg.configured) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Razorpay Partner OAuth is not configured.', 501);
  }
  if (!isServiceRoleConfigured()) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Database service role is not configured.', 501);
  }

  const doFetch = params.fetchImpl ?? fetch;
  const res = await doFetch(`${RAZORPAY_AUTH_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      code: params.code,
      ...(cfg.oauthMode ? { mode: cfg.oauthMode } : {}),
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as RazorpayTokenResponse;
  if (!res.ok || !payload.access_token || !payload.refresh_token || !payload.razorpay_account_id) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(payload, 'Could not exchange Razorpay authorization code.'),
      502
    );
  }

  const expiresInSec =
    typeof payload.expires_in === 'number' && payload.expires_in > 60
      ? payload.expires_in
      : RAZORPAY_TOKEN_TTL_FALLBACK_SEC;
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  const admin = supabaseAdminClient();
  const { error } = await admin.from('sub_merchant_razorpay_accounts').upsert(
    {
      venue_id: params.venueId,
      owner_user_id: params.userId,
      razorpay_account_id: payload.razorpay_account_id,
      access_token_enc: encryptToken(payload.access_token),
      refresh_token_enc: encryptToken(payload.refresh_token),
      public_token: payload.public_token || null,
      token_expires_at: expiresAt,
      scopes: payload.scope || 'read_write',
      status: 'active',
      revoked_at: null,
      last_refreshed_at: nowIso,
      last_refresh_error: null,
      updated_at: nowIso,
    },
    { onConflict: 'venue_id' }
  );

  if (error) {
    throw new RazorpayPartnerError('PROVIDER_ERROR', 'Could not persist Razorpay merchant connection.', 500);
  }

  // If the venue does not already have a verified direct PhonePe/Paytm gateway,
  // mark Razorpay verified on the venue row so online UPI checkout is ready immediately.
  try {
    const { data: pgRow } = await admin
      .from('venue_pg_credentials')
      .select('is_verified, provider')
      .eq('venue_id', params.venueId)
      .maybeSingle();

    const hasDirectPg = Boolean(
      pgRow &&
        (pgRow as { is_verified?: boolean }).is_verified &&
        ['PHONEPE', 'PAYTM'].includes(String((pgRow as { provider?: string }).provider || ''))
    );

    if (!hasDirectPg) {
      await admin
        .from('venues')
        .update({
          payment_provider: 'RAZORPAY',
          pg_is_verified: true,
          updated_at: nowIso,
        })
        .eq('id', params.venueId);
    }

    await admin.from('audit_logs').insert({
      action: 'venue.razorpay_oauth_connected',
      entity: 'sub_merchant_razorpay_accounts',
      entity_id: params.venueId,
      venue_id: params.venueId,
      actor_id: params.userId,
      metadata: {
        razorpay_account_id: payload.razorpay_account_id,
        scopes: payload.scope || 'read_write',
        has_public_token: Boolean(payload.public_token),
        token_expires_at: expiresAt,
      },
    });
  } catch {
    // Non-fatal metadata update
  }

  return {
    razorpayAccountId: payload.razorpay_account_id,
    publicToken: payload.public_token || null,
    expiresAt,
  };
}

export interface SubMerchantTokenResult {
  accessToken: string;
  publicToken: string | null;
  razorpayAccountId: string;
  expiresAt: string;
}

/**
 * Forces a refresh_token exchange for a single venue connection and persists
 * the newly rotated access_token, refresh_token, and public_token.
 */
export async function refreshSubMerchantTokenNow(params: {
  venueId: string;
  razorpayAccountId: string;
  refreshTokenEnc: string;
  existingPublicToken?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<SubMerchantTokenResult> {
  const cfg = getRazorpayPartnerConfig();
  if (!cfg.configured) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Razorpay Partner OAuth credentials are missing.', 501);
  }
  const doFetch = params.fetchImpl ?? fetch;
  const admin = supabaseAdminClient();
  const refreshToken = decryptToken(params.refreshTokenEnc);

  const res = await doFetch(`${RAZORPAY_AUTH_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      ...(cfg.oauthMode ? { mode: cfg.oauthMode } : {}),
    }),
  });

  const refreshed = (await res.json().catch(() => ({}))) as RazorpayTokenResponse;
  const nowIso = new Date().toISOString();

  if (!res.ok || !refreshed.access_token) {
    const errMsg = sanitizeRazorpayError(refreshed, 'Razorpay token refresh failed.');
    await admin
      .from('sub_merchant_razorpay_accounts')
      .update({
        status: 'expired',
        last_refresh_error: errMsg,
        updated_at: nowIso,
      })
      .eq('venue_id', params.venueId);
    throw new RazorpayPartnerError(
      'TOKEN_REFRESH_FAILED',
      'Razorpay session expired. Please reconnect your account.',
      401
    );
  }

  // Razorpay rotates refresh_token on refresh; always persist the newest token.
  const nextRefresh = refreshed.refresh_token || refreshToken;
  const nextPublicToken = refreshed.public_token || params.existingPublicToken || null;
  const expiresInSec =
    typeof refreshed.expires_in === 'number' && refreshed.expires_in > 60
      ? refreshed.expires_in
      : RAZORPAY_TOKEN_TTL_FALLBACK_SEC;
  const nextExpiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  await admin
    .from('sub_merchant_razorpay_accounts')
    .update({
      access_token_enc: encryptToken(refreshed.access_token),
      refresh_token_enc: encryptToken(nextRefresh),
      public_token: nextPublicToken,
      token_expires_at: nextExpiresAt,
      status: 'active',
      last_refreshed_at: nowIso,
      last_refresh_error: null,
      updated_at: nowIso,
    })
    .eq('venue_id', params.venueId);

  return {
    accessToken: refreshed.access_token,
    publicToken: nextPublicToken,
    razorpayAccountId: params.razorpayAccountId,
    expiresAt: nextExpiresAt,
  };
}

/**
 * Returns a valid sub-merchant Bearer access_token + public_token for a venue,
 * automatically refreshing expired tokens via grant_type=refresh_token before returning.
 */
export async function getValidSubMerchantToken(
  venueId: string,
  fetchImpl?: typeof fetch
): Promise<SubMerchantTokenResult> {
  if (!isServiceRoleConfigured()) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Database service role is not configured.', 501);
  }
  const admin = supabaseAdminClient();
  const { data, error } = await admin
    .from('sub_merchant_razorpay_accounts')
    .select('razorpay_account_id, access_token_enc, refresh_token_enc, public_token, token_expires_at, status')
    .eq('venue_id', venueId)
    .maybeSingle();

  if (error || !data) {
    throw new RazorpayPartnerError(
      'ACCOUNT_NOT_CONNECTED',
      'This venue has not connected a Razorpay account yet.',
      409
    );
  }
  if (data.status === 'revoked') {
    throw new RazorpayPartnerError(
      'ACCOUNT_REVOKED',
      'This venue disconnected its Razorpay account.',
      409
    );
  }

  const expiresAtMs = Date.parse(data.token_expires_at);
  if (
    Number.isFinite(expiresAtMs) &&
    expiresAtMs - Date.now() > TOKEN_REFRESH_BUFFER_MS &&
    data.status === 'active'
  ) {
    return {
      accessToken: decryptToken(data.access_token_enc),
      publicToken: (data.public_token as string | null) || null,
      razorpayAccountId: data.razorpay_account_id,
      expiresAt: data.token_expires_at,
    };
  }

  return refreshSubMerchantTokenNow({
    venueId,
    razorpayAccountId: data.razorpay_account_id,
    refreshTokenEnc: data.refresh_token_enc,
    existingPublicToken: (data.public_token as string | null) || null,
    fetchImpl,
  });
}

/**
 * Proactive 90-day OAuth token refresh cron helper.
 * Tracks expiring active connections (within `refreshWithinDays`, default 14 days),
 * refreshes access_token + refresh_token + public_token before expiry, and alerts
 * venue owners if a refresh fails.
 */
export async function refreshExpiringRazorpayTokens(params?: {
  refreshWithinDays?: number;
  limit?: number;
  fetchImpl?: typeof fetch;
  sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
}): Promise<{
  scanned: number;
  refreshed: number;
  failed: number;
  errors: Array<{ venueId: string; reason: string }>;
}> {
  if (!isServiceRoleConfigured()) {
    return { scanned: 0, refreshed: 0, failed: 0, errors: [] };
  }
  const days = Math.max(1, Math.min(89, params?.refreshWithinDays ?? 14));
  const limit = Math.max(1, Math.min(100, params?.limit ?? 50));
  const cutoffIso = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const admin = supabaseAdminClient();
  const { data: rows, error } = await admin
    .from('sub_merchant_razorpay_accounts')
    .select('venue_id, razorpay_account_id, refresh_token_enc, public_token, token_expires_at')
    .eq('status', 'active')
    .lt('token_expires_at', cutoffIso)
    .order('token_expires_at', { ascending: true })
    .limit(limit);

  if (error || !rows || rows.length === 0) {
    return { scanned: 0, refreshed: 0, failed: 0, errors: [] };
  }

  let refreshed = 0;
  let failed = 0;
  const errors: Array<{ venueId: string; reason: string }> = [];
  const sendEmail = params?.sendEmailImpl ?? sendTransactionalEmail;

  for (const row of rows as Array<{
    venue_id: string;
    razorpay_account_id: string;
    refresh_token_enc: string;
    public_token: string | null;
    token_expires_at: string;
  }>) {
    try {
      await refreshSubMerchantTokenNow({
        venueId: row.venue_id,
        razorpayAccountId: row.razorpay_account_id,
        refreshTokenEnc: row.refresh_token_enc,
        existingPublicToken: row.public_token,
        fetchImpl: params?.fetchImpl,
      });
      refreshed += 1;
    } catch (err) {
      failed += 1;
      const reason = err instanceof Error ? err.message : 'refresh_failed';
      errors.push({ venueId: row.venue_id, reason });

      structuredLog('error', 'razorpay_oauth_cron_refresh_failed', {
        venue_id: row.venue_id,
        razorpay_account_id: row.razorpay_account_id,
        reason,
      });

      try {
        const { venueName, email } = await resolveOwnerEmailForVenue(row.venue_id);
        if (email) {
          const setupUrl = `${resolveAppUrl().replace(/\/+$/, '')}/owner/venues/${row.venue_id}/payments/setup`;
          await sendEmail({
            to: email,
            subject: `Action needed: Reconnect Razorpay for ${venueName}`,
            text: [
              `Hello,`,
              ``,
              `BookTurfly tried to auto-refresh your 90-day Razorpay connection for ${venueName}, but Razorpay requested a fresh login.`,
              ``,
              `Please click below to reconnect Razorpay in one tap so players can keep paying via UPI directly into your bank account:`,
              setupUrl,
              ``,
              `BookTurfly Operations`,
            ].join('\n'),
            idempotencyKey: `rzp-refresh-fail:${row.venue_id}:${new Date().toISOString().slice(0, 10)}`,
          });
        }
      } catch {
        // Never abort remaining refreshes if email fails
      }
    }
  }

  return { scanned: rows.length, refreshed, failed, errors };
}

/**
 * Handles Razorpay `account.app.authorization_revoked` webhook cleanly:
 * marks account revoked, switches venue to Pay-at-Venue fallback if no direct
 * PhonePe/Paytm gateway is verified, logs an audit entry, and alerts the owner.
 */
export async function handleRazorpayAuthorizationRevoked(params: {
  razorpayAccountId: string;
  sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
}): Promise<{ revokedVenues: number }> {
  if (!isServiceRoleConfigured() || !isSafeRazorpayId(params.razorpayAccountId)) {
    return { revokedVenues: 0 };
  }
  const admin = supabaseAdminClient();
  const nowIso = new Date().toISOString();

  const { data: rows } = await admin
    .from('sub_merchant_razorpay_accounts')
    .update({ status: 'revoked', revoked_at: nowIso, updated_at: nowIso })
    .eq('razorpay_account_id', params.razorpayAccountId)
    .select('venue_id');

  const affected = (rows as Array<{ venue_id: string }> | null) || [];
  const sendEmail = params.sendEmailImpl ?? sendTransactionalEmail;

  for (const row of affected) {
    try {
      const { data: pgRow } = await admin
        .from('venue_pg_credentials')
        .select('is_verified, provider')
        .eq('venue_id', row.venue_id)
        .maybeSingle();

      const hasDirectPg = Boolean(
        pgRow &&
          (pgRow as { is_verified?: boolean }).is_verified &&
          ['PHONEPE', 'PAYTM'].includes(String((pgRow as { provider?: string }).provider || ''))
      );

      if (!hasDirectPg) {
        await admin
          .from('venues')
          .update({
            pg_is_verified: false,
            payment_policy: 'pay_at_venue',
            updated_at: nowIso,
          })
          .eq('id', row.venue_id);
      }

      await admin.from('audit_logs').insert({
        action: 'venue.razorpay_oauth_revoked',
        entity: 'sub_merchant_razorpay_accounts',
        entity_id: row.venue_id,
        venue_id: row.venue_id,
        metadata: {
          razorpay_account_id: params.razorpayAccountId,
          switched_to_pay_at_venue: !hasDirectPg,
        },
      });

      const { venueName, email } = await resolveOwnerEmailForVenue(row.venue_id);
      if (email) {
        const setupUrl = `${resolveAppUrl().replace(/\/+$/, '')}/owner/venues/${row.venue_id}/payments/setup`;
        await sendEmail({
          to: email,
          subject: `Razorpay disconnected for ${venueName} - Pay at Venue active`,
          text: [
            `Hello,`,
            ``,
            `Your Razorpay account (${params.razorpayAccountId}) revoked BookTurfly app access for ${venueName}.`,
            hasDirectPg
              ? `Your verified direct UPI gateway remains active.`
              : `So players can keep booking without interruption, BookTurfly automatically switched ${venueName} to Pay at Venue.`,
            ``,
            `To reconnect Razorpay anytime, visit:`,
            setupUrl,
            ``,
            `BookTurfly Operations`,
          ].join('\n'),
          idempotencyKey: `rzp-revoked:${row.venue_id}:${nowIso.slice(0, 13)}`,
        });
      }
    } catch {
      // Best effort per venue
    }
  }

  return { revokedVenues: affected.length };
}

/**
 * Revokes the sub-merchant's Razorpay OAuth token from BookTurfly and marks DB revoked.
 */
export async function revokeSubMerchantToken(venueId: string): Promise<{ ok: true }> {
  if (!isServiceRoleConfigured()) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Database service role is not configured.', 501);
  }
  const admin = supabaseAdminClient();
  const { data } = await admin
    .from('sub_merchant_razorpay_accounts')
    .select('access_token_enc, refresh_token_enc')
    .eq('venue_id', venueId)
    .maybeSingle();

  const cfg = getRazorpayPartnerConfig();
  if (data && cfg.configured) {
    try {
      const accessToken = decryptToken(data.access_token_enc);
      await fetch(`${RAZORPAY_AUTH_BASE}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          token_type_hint: 'access_token',
          token: accessToken,
        }),
      });
    } catch {
      // Proceed to mark revoked locally even if remote revoke fails.
    }
  }

  const nowIso = new Date().toISOString();
  await admin
    .from('sub_merchant_razorpay_accounts')
    .update({ status: 'revoked', revoked_at: nowIso, updated_at: nowIso })
    .eq('venue_id', venueId);

  return {
     ok: true,
  };
}

/**
 * Verifies that a venue's stored Razorpay Partner OAuth connection can actually
 * create live orders (`POST /v1/orders`) without an OAuth App Mode vs Request Mode
 * mismatch (which occurs when Development Client ID/Secret are set in production env).
 */
export async function verifySubMerchantRazorpayConnection(params: {
  venueId: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  code?: 'NOT_CONNECTED' | 'APP_MODE_MISMATCH' | 'MISSING_PUBLIC_TOKEN' | 'PROVIDER_ERROR';
  message: string;
  razorpayAccountId?: string;
  publicTokenMode?: 'live' | 'test';
}> {
  try {
    const { accessToken, publicToken, razorpayAccountId } = await getValidSubMerchantToken(
      params.venueId,
      params.fetchImpl
    );
    if (!publicToken) {
      return {
        ok: false,
        code: 'MISSING_PUBLIC_TOKEN',
        message: 'This venue must reconnect Razorpay so Razorpay issues a Checkout public token.',
      };
    }

    const doFetch = params.fetchImpl ?? fetch;
    const res = await doFetch(`${RAZORPAY_API_BASE}/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: 100,
        currency: 'INR',
        receipt: `bt_chk_${Date.now().toString(36)}`.slice(0, 40),
        payment_capture: 1,
        notes: {
          kind: 'oauth_health_check',
          venue_id: params.venueId,
        },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !data.id) {
      const desc = sanitizeRazorpayError(data, 'Razorpay rejected order verification.');
      const isModeMismatch = desc.toLowerCase().includes('mismatch in app mode and request mode');

      if (isServiceRoleConfigured()) {
        const admin = supabaseAdminClient();
        await admin
          .from('sub_merchant_razorpay_accounts')
          .update({
            last_refresh_error: desc,
            updated_at: new Date().toISOString(),
          })
          .eq('venue_id', params.venueId);
      }

      if (isModeMismatch) {
        return {
          ok: false,
          code: 'APP_MODE_MISMATCH',
          razorpayAccountId,
          message:
            'Razorpay Partner App mode mismatch: Vercel has Development (Test) RAZORPAY_CLIENT_ID / RAZORPAY_CLIENT_SECRET while connecting in Live mode. Replace them with your Production OAuth Client ID and Client Secret from Razorpay Partner Dashboard -> Applications, then reconnect Razorpay.',
        };
      }

      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        razorpayAccountId,
        message: desc,
      };
    }

    return {
      ok: true,
      razorpayAccountId,
      publicTokenMode: publicToken.startsWith('rzp_test_') ? 'test' : 'live',
      message: 'Razorpay OAuth connection verified with a live INR 1 order check.',
    };
  } catch (err) {
    if (err instanceof RazorpayPartnerError && err.code === 'ACCOUNT_NOT_CONNECTED') {
      return {
        ok: false,
        code: 'NOT_CONNECTED',
        message: 'Connect your Razorpay account first via Connect with Razorpay above.',
      };
    }
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: err instanceof Error ? err.message : 'Could not verify Razorpay OAuth connection.',
    };
  }
}

/**
 * Creates a Razorpay Order on the sub-merchant's account using their OAuth Bearer
 * `access_token` (`payment_capture: 1`) and returns `orderId` + `publicToken`
 * so the frontend can launch Razorpay Standard Checkout (`checkout.js`) with
 * `key: public_token`, routing UPI/card money 100% directly to the turf owner's bank.
 */
export async function createSubMerchantCheckoutOrder(params: {
  venueId: string;
  amountPaise: number;
  receiptId: string;
  bookingId?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<{
  orderId: string;
  publicToken: string;
  razorpayAccountId: string;
  amountPaise: number;
  currency: 'INR';
  receiptId: string;
}> {
  if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise < 100) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Amount must be at least 100 paise (INR 1).', 400);
  }

  const { accessToken, publicToken, razorpayAccountId } = await getValidSubMerchantToken(
    params.venueId,
    params.fetchImpl
  );
  if (!publicToken) {
    throw new RazorpayPartnerError(
      'ACCOUNT_NOT_CONNECTED',
      'This venue must reconnect Razorpay to issue a Checkout public token.',
      409
    );
  }

  const admin = supabaseAdminClient();
  if (params.bookingId) {
    const minValidIso = new Date(Date.now() + 2 * 60_000).toISOString();
    const { data: existingOrder } = await admin
      .from('razorpay_upi_transactions')
      .select('razorpay_order_id, receipt_id, amount_paise, flow, status')
      .eq('booking_id', params.bookingId)
      .eq('venue_id', params.venueId)
      .eq('flow', 'standard_checkout')
      .eq('status', 'created')
      .eq('amount_paise', params.amountPaise)
      .gt('close_by', minValidIso)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const row = existingOrder as {
      razorpay_order_id?: string | null;
      receipt_id?: string | null;
      amount_paise?: number | null;
      flow?: string | null;
      status?: string | null;
    } | null;

    if (
      row?.razorpay_order_id &&
      row.flow === 'standard_checkout' &&
      row.status === 'created'
    ) {
      return {
        orderId: row.razorpay_order_id,
        publicToken,
        razorpayAccountId,
        amountPaise: row.amount_paise ?? params.amountPaise,
        currency: 'INR',
        receiptId: row.receipt_id || params.receiptId,
      };
    }
  }

  const doFetch = params.fetchImpl ?? fetch;
  const orderRes = await doFetch(`${RAZORPAY_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: 'INR',
      receipt: params.receiptId.slice(0, 40),
      payment_capture: 1,
      notes: {
        internal_order_id: params.receiptId,
        venue_id: params.venueId,
        ...(params.bookingId ? { booking_id: params.bookingId } : {}),
      },
    }),
  });

  const orderData = (await orderRes.json().catch(() => ({}))) as Record<string, any>;
  if (!orderRes.ok || !orderData.id) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(orderData, 'Could not create Razorpay order.'),
      502
    );
  }

  const closeBy = new Date(Date.now() + 15 * 60_000).toISOString();
  await admin.from('razorpay_upi_transactions').insert({
    venue_id: params.venueId,
    booking_id: params.bookingId || null,
    receipt_id: params.receiptId,
    flow: 'standard_checkout',
    razorpay_account_id: razorpayAccountId,
    razorpay_order_id: String(orderData.id),
    amount_paise: params.amountPaise,
    currency: 'INR',
    status: 'created',
    close_by: closeBy,
  });

  return {
    orderId: String(orderData.id),
    publicToken,
    razorpayAccountId,
    amountPaise: params.amountPaise,
    currency: 'INR',
    receiptId: params.receiptId,
  };
}

/**
 * Creates a Razorpay Order + S2S UPI Intent payment on behalf of a sub-merchant
 * using their OAuth Bearer token.
 */
export async function createSubMerchantUpiIntent(params: {
  venueId: string;
  amountPaise: number;
  currency?: 'INR';
  receiptId: string;
  bookingId?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
}): Promise<{
  orderId: string;
  paymentId: string | null;
  upiIntentUri: string | null;
  publicToken: string | null;
  amountPaise: number;
  currency: 'INR';
  status: string;
}> {
  if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise < 100) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Amount must be at least 100 paise (INR 1).', 400);
  }
  const { accessToken, publicToken, razorpayAccountId } = await getValidSubMerchantToken(params.venueId);
  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  // 1. Create Order on the sub-merchant's Razorpay account (auto-capture enabled)
  const orderRes = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: 'INR',
      receipt: params.receiptId.slice(0, 40),
      payment_capture: 1,
      notes: {
        internal_order_id: params.receiptId,
        venue_id: params.venueId,
        ...(params.bookingId ? { booking_id: params.bookingId } : {}),
      },
    }),
  });
  const orderData = (await orderRes.json().catch(() => ({}))) as Record<string, any>;
  if (!orderRes.ok || !orderData.id) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(orderData, 'Could not create Razorpay order.'),
      502
    );
  }

  // 2. Initiate S2S UPI Intent payment for this Order
  const upiRes = await fetch(`${RAZORPAY_API_BASE}/payments/create/upi`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: 'INR',
      email: params.customerEmail || 'player@bookturfly.in',
      contact: params.customerPhone || '+919999999999',
      order_id: orderData.id,
      method: 'upi',
      upi: { flow: 'intent' },
      description: `BookTurfly booking ${params.receiptId}`,
    }),
  });
  const upiData = (await upiRes.json().catch(() => ({}))) as Record<string, any>;
  if (!upiRes.ok) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(upiData, 'Could not initiate UPI Intent.'),
      502
    );
  }

  const paymentId =
    typeof upiData.razorpay_payment_id === 'string'
      ? upiData.razorpay_payment_id
      : typeof upiData.id === 'string'
        ? upiData.id
        : null;
  const upiIntentUri =
    typeof upiData.link === 'string'
      ? upiData.link
      : typeof upiData.next?.[0]?.url === 'string'
        ? upiData.next[0].url
        : null;

  const admin = supabaseAdminClient();
  await admin.from('razorpay_upi_transactions').insert({
    venue_id: params.venueId,
    booking_id: params.bookingId || null,
    receipt_id: params.receiptId,
    flow: 'upi_intent',
    razorpay_account_id: razorpayAccountId,
    razorpay_order_id: String(orderData.id),
    razorpay_payment_id: paymentId,
    amount_paise: params.amountPaise,
    currency: 'INR',
    status: 'created',
    upi_intent_uri: upiIntentUri,
    close_by: new Date(Date.now() + 6 * 60_000).toISOString(),
  });

  return {
    orderId: String(orderData.id),
    paymentId,
    upiIntentUri,
    publicToken,
    amountPaise: params.amountPaise,
    currency: 'INR',
    status: 'created',
  };
}

/**
 * Captures an authorized Razorpay payment using the sub-merchant's OAuth Bearer token.
 */
export async function captureSubMerchantPayment(params: {
  venueId: string;
  paymentId: string;
  amountPaise: number;
  fetchImpl?: typeof fetch;
}): Promise<{ paymentId: string; status: string }> {
  const { accessToken } = await getValidSubMerchantToken(params.venueId, params.fetchImpl);
  const doFetch = params.fetchImpl ?? fetch;
  const res = await doFetch(
    `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(params.paymentId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: 'INR',
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not capture authorized payment.'),
      502
    );
  }
  return {
    paymentId: String(data.id || params.paymentId),
    status: typeof data.status === 'string' ? data.status : 'captured',
  };
}

export interface FetchedRazorpayPayment {
  paymentId: string;
  orderId: string | null;
  status: string;
  amountPaise: number | null;
  currency: string;
  method: string | null;
  captured: boolean;
}

/**
 * Fallback Fetch Payment API (`GET /v1/payments/{id}`) using the sub-merchant's
 * OAuth Bearer token (works even if webhooks are delayed or disabled).
 */
export async function fetchSubMerchantPaymentStatus(params: {
  venueId: string;
  paymentId: string;
  fetchImpl?: typeof fetch;
}): Promise<FetchedRazorpayPayment> {
  const { accessToken } = await getValidSubMerchantToken(params.venueId, params.fetchImpl);
  const doFetch = params.fetchImpl ?? fetch;
  const res = await doFetch(`${RAZORPAY_API_BASE}/payments/${encodeURIComponent(params.paymentId)}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not fetch payment status.'),
      502
    );
  }
  const status = typeof data.status === 'string' ? data.status : 'created';
  return {
    paymentId: String(data.id || params.paymentId),
    orderId: typeof data.order_id === 'string' ? data.order_id : null,
    status,
    amountPaise: typeof data.amount === 'number' ? data.amount : null,
    currency: typeof data.currency === 'string' ? data.currency : 'INR',
    method: typeof data.method === 'string' ? data.method : null,
    captured: status === 'captured' || data.captured === true,
  };
}

/**
 * Fallback Order Payments Fetch API (`GET /v1/orders/{orderId}/payments`) using
 * the sub-merchant's OAuth Bearer token, used when only `order_id` is stored.
 */
export async function fetchSubMerchantOrderPayments(params: {
  venueId: string;
  orderId: string;
  fetchImpl?: typeof fetch;
}): Promise<FetchedRazorpayPayment[]> {
  const { accessToken } = await getValidSubMerchantToken(params.venueId, params.fetchImpl);
  const doFetch = params.fetchImpl ?? fetch;
  const res = await doFetch(
    `${RAZORPAY_API_BASE}/orders/${encodeURIComponent(params.orderId)}/payments`,
    {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    }
  );
  const data = (await res.json().catch(() => ({}))) as { items?: Array<Record<string, any>> };
  if (!res.ok) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not fetch order payments.'),
      502
    );
  }
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .filter((item) => typeof item.id === 'string')
    .map((item) => ({
      paymentId: String(item.id),
      orderId: typeof item.order_id === 'string' ? item.order_id : params.orderId,
      status: typeof item.status === 'string' ? item.status : 'created',
      amountPaise: typeof item.amount === 'number' ? item.amount : null,
      currency: typeof item.currency === 'string' ? item.currency : 'INR',
      method: typeof item.method === 'string' ? item.method : null,
      captured: item.status === 'captured' || item.captured === true,
    }));
}

/**
 * Server-authoritative payment verification & DB sync via Razorpay Fetch Payment /
 * Order Payments API. Never trusts client redirects; confirms amount, order_id,
 * currency, and live captured status before marking the booking paid.
 */
export async function verifyAndSyncSubMerchantPayment(params: {
  venueId: string;
  bookingId?: string | null;
  orderId?: string | null;
  paymentId?: string | null;
  expectedAmountPaise?: number | null;
  fetchImpl?: typeof fetch;
}): Promise<{
  verified: boolean;
  status: string;
  paymentId: string | null;
  orderId: string | null;
  amountPaise: number | null;
}> {
  if (!isServiceRoleConfigured()) {
    throw new RazorpayPartnerError('NOT_CONFIGURED', 'Database service role is not configured.', 501);
  }

  let live: FetchedRazorpayPayment | null = null;
  if (params.paymentId && isSafeRazorpayId(params.paymentId) && params.paymentId.startsWith('pay_')) {
    live = await fetchSubMerchantPaymentStatus({
      venueId: params.venueId,
      paymentId: params.paymentId,
      fetchImpl: params.fetchImpl,
    });
  } else if (params.orderId && isSafeRazorpayId(params.orderId) && params.orderId.startsWith('order_')) {
    const payments = await fetchSubMerchantOrderPayments({
      venueId: params.venueId,
      orderId: params.orderId,
      fetchImpl: params.fetchImpl,
    });
    live =
      payments.find((p) => p.status === 'captured') ||
      payments.find((p) => p.status === 'authorized') ||
      payments.find((p) => p.status === 'failed') ||
      payments[0] ||
      null;
  }

  if (!live) {
    return {
      verified: false,
      status: 'created',
      paymentId: params.paymentId || null,
      orderId: params.orderId || null,
      amountPaise: null,
    };
  }

  if (params.orderId && live.orderId && live.orderId !== params.orderId) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Payment does not belong to this order.', 400);
  }
  if (live.currency !== 'INR') {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Unsupported payment currency.', 400);
  }
  if (
    typeof params.expectedAmountPaise === 'number' &&
    params.expectedAmountPaise > 0 &&
    typeof live.amountPaise === 'number' &&
    live.amountPaise < params.expectedAmountPaise
  ) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Captured payment amount does not match booking.', 400);
  }

  // Auto-capture if Razorpay returned `authorized` (ensures funds settle immediately)
  if (live.status === 'authorized' && live.amountPaise && live.amountPaise >= 100) {
    try {
      const cap = await captureSubMerchantPayment({
        venueId: params.venueId,
        paymentId: live.paymentId,
        amountPaise: live.amountPaise,
        fetchImpl: params.fetchImpl,
      });
      if (cap.status === 'captured') {
        live = { ...live, status: 'captured', captured: true };
      }
    } catch {
      // Keep status as 'authorized'; webhook payment.captured will still reconcile
    }
  }

  const admin = supabaseAdminClient();
  const nowIso = new Date().toISOString();

  if (['authorized', 'captured', 'failed'].includes(live.status)) {
    const updatePayload = {
      status: live.status,
      razorpay_payment_id: live.paymentId,
      updated_at: nowIso,
    };
    let resolvedBookingId = params.bookingId || null;

    if (params.orderId && isSafeRazorpayId(params.orderId)) {
      const { data: tx } = await admin
        .from('razorpay_upi_transactions')
        .update(updatePayload)
        .eq('razorpay_order_id', params.orderId)
        .eq('venue_id', params.venueId)
        .select('booking_id')
        .maybeSingle();
      resolvedBookingId = resolvedBookingId || ((tx as { booking_id?: string | null } | null)?.booking_id ?? null);
    } else {
      const { data: tx } = await admin
        .from('razorpay_upi_transactions')
        .update(updatePayload)
        .eq('razorpay_payment_id', live.paymentId)
        .eq('venue_id', params.venueId)
        .select('booking_id')
        .maybeSingle();
      resolvedBookingId = resolvedBookingId || ((tx as { booking_id?: string | null } | null)?.booking_id ?? null);
    }

    if (live.status === 'captured' && resolvedBookingId) {
      await admin
        .from('bookings')
        .update({
          status: 'confirmed',
          payment_status: 'paid',
          payment_method: 'upi',
          payment_transaction_id: live.paymentId,
          payment_expires_at: null,
          updated_at: nowIso,
        })
        .eq('id', resolvedBookingId)
        .in('status', ['pending_payment', 'held', 'confirmed']);
    }
  }

  return {
    verified: live.status === 'captured',
    status: live.status,
    paymentId: live.paymentId,
    orderId: live.orderId || params.orderId || null,
    amountPaise: live.amountPaise,
  };
}

/**
 * Fallback booking-level Razorpay Fetch Payment poller.
 * Invoked by `/api/bookings/[id]/status`, `/checkout/[bookingId]`, and the
 * reconciliation job whenever a booking is still `held` / `pending_payment`
 * with an open `razorpay_upi_transactions` row.
 */
export async function pollRazorpayBookingPayment(
  bookingId: string,
  fetchImpl?: typeof fetch
): Promise<{ checked: boolean; status: string | null; confirmed: boolean }> {
  if (!isServiceRoleConfigured()) {
    return { checked: false, status: null, confirmed: false };
  }
  const admin = supabaseAdminClient();
  const { data: tx } = await admin
    .from('razorpay_upi_transactions')
    .select('venue_id, booking_id, razorpay_order_id, razorpay_payment_id, amount_paise, status')
    .eq('booking_id', bookingId)
    .in('status', ['created', 'authorized'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tx) {
    return { checked: false, status: null, confirmed: false };
  }

  const row = tx as {
    venue_id: string;
    booking_id: string | null;
    razorpay_order_id: string | null;
    razorpay_payment_id: string | null;
    amount_paise: number;
    status: string;
  };

  if (!row.razorpay_payment_id && !row.razorpay_order_id) {
    return { checked: false, status: row.status, confirmed: false };
  }

  const res = await verifyAndSyncSubMerchantPayment({
    venueId: row.venue_id,
    bookingId: row.booking_id || bookingId,
    orderId: row.razorpay_order_id,
    paymentId: row.razorpay_payment_id,
    expectedAmountPaise: row.amount_paise,
    fetchImpl,
  });

  return {
    checked: true,
    status: res.status,
    confirmed: res.verified,
  };
}

/**
 * Initiates a full or partial refund on the sub-merchant's Razorpay account
 * using their OAuth Bearer token (`POST /v1/payments/{id}/refund`).
 */
export async function createSubMerchantRefund(params: {
  venueId: string;
  paymentId: string;
  bookingId?: string | null;
  amountPaise?: number;
  speed?: 'normal' | 'optimum';
  notes?: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<{
  refundId: string;
  paymentId: string;
  amountPaise: number;
  status: 'pending' | 'processed' | 'failed';
  speedProcessed: string | null;
}> {
  if (!isSafeRazorpayId(params.paymentId) || !params.paymentId.startsWith('pay_')) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Valid Razorpay payment_id is required.', 400);
  }
  if (params.amountPaise !== undefined && (!Number.isSafeInteger(params.amountPaise) || params.amountPaise < 100)) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Refund amount must be at least 100 paise.', 400);
  }

  const { accessToken, razorpayAccountId } = await getValidSubMerchantToken(
    params.venueId,
    params.fetchImpl
  );
  const doFetch = params.fetchImpl ?? fetch;
  const body: Record<string, unknown> = {
    speed: params.speed || 'normal',
    notes: {
      venue_id: params.venueId,
      ...(params.bookingId ? { booking_id: params.bookingId } : {}),
      ...(params.notes || {}),
    },
  };
  if (params.amountPaise !== undefined) {
    body.amount = params.amountPaise;
  }

  const res = await doFetch(
    `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(params.paymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    }
  );
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok || !data.id) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not create Razorpay refund.'),
      502
    );
  }

  const status: 'pending' | 'processed' | 'failed' =
    data.status === 'processed' ? 'processed' : data.status === 'failed' ? 'failed' : 'pending';
  const amountPaise = typeof data.amount === 'number' ? data.amount : params.amountPaise || 0;
  const speedProcessed = typeof data.speed_processed === 'string' ? data.speed_processed : null;

  const admin = supabaseAdminClient();
  const nowIso = new Date().toISOString();
  await admin.from('razorpay_refunds').upsert(
    {
      venue_id: params.venueId,
      booking_id: params.bookingId || null,
      razorpay_account_id: razorpayAccountId,
      razorpay_refund_id: String(data.id),
      razorpay_payment_id: params.paymentId,
      amount_paise: Math.max(100, amountPaise),
      currency: 'INR',
      status,
      speed_processed: speedProcessed,
      updated_at: nowIso,
    },
    { onConflict: 'razorpay_refund_id' }
  );

  return {
    refundId: String(data.id),
    paymentId: params.paymentId,
    amountPaise,
    status,
    speedProcessed,
  };
}

/**
 * Fallback Fetch Refund API (`GET /v1/refunds/{id}`) using the sub-merchant's
 * OAuth Bearer token; syncs `processed` / `failed` refund state to Postgres
 * even if `refund.processed` / `refund.failed` webhooks are delayed or disabled.
 */
export async function fetchSubMerchantRefund(params: {
  venueId: string;
  refundId: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  refundId: string;
  paymentId: string | null;
  amountPaise: number | null;
  status: 'pending' | 'processed' | 'failed';
  speedProcessed: string | null;
}> {
  if (!isSafeRazorpayId(params.refundId) || !params.refundId.startsWith('rfnd_')) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Valid Razorpay refund_id is required.', 400);
  }

  const { accessToken, razorpayAccountId } = await getValidSubMerchantToken(
    params.venueId,
    params.fetchImpl
  );
  const doFetch = params.fetchImpl ?? fetch;
  const res = await doFetch(`${RAZORPAY_API_BASE}/refunds/${encodeURIComponent(params.refundId)}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok || !data.id) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not fetch Razorpay refund status.'),
      502
    );
  }

  const status: 'pending' | 'processed' | 'failed' =
    data.status === 'processed' ? 'processed' : data.status === 'failed' ? 'failed' : 'pending';
  const paymentId = typeof data.payment_id === 'string' ? data.payment_id : null;
  const amountPaise = typeof data.amount === 'number' ? data.amount : null;
  const speedProcessed = typeof data.speed_processed === 'string' ? data.speed_processed : null;

  await syncRazorpayRefundState({
    venueId: params.venueId,
    razorpayAccountId,
    refundId: String(data.id),
    paymentId,
    amountPaise,
    status,
    speedProcessed,
    failureReason: status === 'failed' ? sanitizeRazorpayError(data, 'Refund failed at Razorpay') : null,
  });

  return {
    refundId: String(data.id),
    paymentId,
    amountPaise,
    status,
    speedProcessed,
  };
}

/**
 * Shared DB state sync for both `refund.processed` / `refund.failed` webhooks
 * and Fetch Refund API fallback queries.
 */
export async function syncRazorpayRefundState(params: {
  venueId?: string | null;
  razorpayAccountId?: string | null;
  refundId: string;
  paymentId?: string | null;
  amountPaise?: number | null;
  status: 'pending' | 'processed' | 'failed';
  speedProcessed?: string | null;
  failureReason?: string | null;
}): Promise<{ bookingId: string | null }> {
  if (!isServiceRoleConfigured()) return { bookingId: null };
  const admin = supabaseAdminClient();
  const nowIso = new Date().toISOString();

  let venueId = params.venueId || null;
  let bookingId: string | null = null;
  let txAmountPaise: number | null = null;
  let accountId = params.razorpayAccountId || null;

  if (params.paymentId && isSafeRazorpayId(params.paymentId)) {
    const { data: tx } = await admin
      .from('razorpay_upi_transactions')
      .select('venue_id, booking_id, amount_paise, razorpay_account_id')
      .eq('razorpay_payment_id', params.paymentId)
      .maybeSingle();

    if (tx) {
      const row = tx as {
        venue_id: string;
        booking_id: string | null;
        amount_paise: number;
        razorpay_account_id: string;
      };
      venueId = venueId || row.venue_id;
      bookingId = row.booking_id;
      txAmountPaise = row.amount_paise;
      accountId = accountId || row.razorpay_account_id;
    }
  }

  if (venueId && accountId && params.paymentId) {
    await admin.from('razorpay_refunds').upsert(
      {
        venue_id: venueId,
        booking_id: bookingId,
        razorpay_account_id: accountId,
        razorpay_refund_id: params.refundId,
        razorpay_payment_id: params.paymentId,
        amount_paise: Math.max(100, params.amountPaise || txAmountPaise || 100),
        currency: 'INR',
        status: params.status,
        speed_processed: params.speedProcessed || null,
        failure_reason: params.failureReason || null,
        updated_at: nowIso,
      },
      { onConflict: 'razorpay_refund_id' }
    );
  } else {
    await admin
      .from('razorpay_refunds')
      .update({
        status: params.status,
        speed_processed: params.speedProcessed || undefined,
        failure_reason: params.failureReason || undefined,
        updated_at: nowIso,
      })
      .eq('razorpay_refund_id', params.refundId);
  }

  if (params.status === 'processed' && params.paymentId && isSafeRazorpayId(params.paymentId)) {
    const isFullRefund =
      !txAmountPaise || !params.amountPaise || params.amountPaise >= txAmountPaise;
    await admin
      .from('razorpay_upi_transactions')
      .update({
        status: isFullRefund ? 'refunded' : 'partially_refunded',
        updated_at: nowIso,
      })
      .eq('razorpay_payment_id', params.paymentId);

    if (bookingId && isFullRefund) {
      await admin
        .from('bookings')
        .update({ payment_status: 'refunded', updated_at: nowIso })
        .eq('id', bookingId);
    }
  }

  if (venueId) {
    await admin.from('audit_logs').insert({
      action: params.status === 'failed' ? 'payment.razorpay_refund_failed' : 'payment.razorpay_refund_synced',
      entity: 'razorpay_refunds',
      entity_id: params.refundId,
      venue_id: venueId,
      metadata: {
        booking_id: bookingId,
        razorpay_payment_id: params.paymentId || null,
        amount_paise: params.amountPaise ?? null,
        status: params.status,
        failure_reason: params.failureReason || null,
      },
    });
  }

  return { bookingId };
}

/**
 * Generates a single-use, fixed-amount Dynamic UPI QR code on the sub-merchant's
 * Razorpay account. Enforces Razorpay's minimum 15-minute close_by requirement.
 */
export async function createSubMerchantDynamicQr(params: {
  venueId: string;
  amountPaise: number;
  description: string;
  closeByMinutes?: number;
  internalOrderId: string;
  bookingId?: string | null;
}): Promise<{
  id: string;
  imageUrl: string | null;
  status: string;
  closeBy: number;
  amountPaise: number;
}> {
  if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise < 100) {
    throw new RazorpayPartnerError('INVALID_REQUEST', 'Amount must be at least 100 paise (INR 1).', 400);
  }
  const minutes = Math.min(
    MAX_QR_CLOSE_BY_MINUTES,
    Math.max(MIN_QR_CLOSE_BY_MINUTES, Math.round(params.closeByMinutes ?? MIN_QR_CLOSE_BY_MINUTES))
  );
  const admin = supabaseAdminClient();

  // Reuse an existing active, unexpired Dynamic QR for the same booking & amount
  // so page refreshes or concurrent mounts never mint duplicate QR codes at Razorpay.
  if (params.bookingId) {
    const minValidIso = new Date(Date.now() + 2 * 60_000).toISOString();
    const { data: existingQr } = await admin
      .from('razorpay_upi_transactions')
      .select('razorpay_qr_id, qr_image_url, close_by, amount_paise')
      .eq('booking_id', params.bookingId)
      .eq('venue_id', params.venueId)
      .eq('flow', 'dynamic_qr')
      .eq('status', 'created')
      .eq('amount_paise', params.amountPaise)
      .gt('close_by', minValidIso)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const row = existingQr as {
      razorpay_qr_id?: string | null;
      qr_image_url?: string | null;
      close_by?: string | null;
      amount_paise?: number | null;
    } | null;

    if (row?.razorpay_qr_id && row?.qr_image_url && row?.close_by) {
      const existingCloseBy = Math.floor(Date.parse(row.close_by) / 1000);
      if (Number.isFinite(existingCloseBy) && existingCloseBy > Math.floor(Date.now() / 1000) + 60) {
        return {
          id: row.razorpay_qr_id,
          imageUrl: row.qr_image_url,
          status: 'active',
          closeBy: existingCloseBy,
          amountPaise: row.amount_paise ?? params.amountPaise,
        };
      }
    }
  }

  const closeBy = Math.floor(Date.now() / 1000) + minutes * 60;
  const { accessToken, razorpayAccountId } = await getValidSubMerchantToken(params.venueId);

  const res = await fetch(`${RAZORPAY_API_BASE}/payments/qr_codes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      type: 'upi_qr',
      name: params.description.slice(0, 80),
      usage: 'single_use',
      fixed_amount: true,
      payment_amount: params.amountPaise,
      description: params.description.slice(0, 200),
      close_by: closeBy,
      notes: {
        internal_order_id: params.internalOrderId,
        venue_id: params.venueId,
        ...(params.bookingId ? { booking_id: params.bookingId } : {}),
      },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok || !data.id) {
    structuredLog('error', 'razorpay_qr_failed', {
      venue_id: params.venueId,
      http_status: res.status,
      error_code: data?.error?.code || data?.code || null,
      error_description: typeof data?.error?.description === 'string' ? data.error.description.slice(0, 180) : null,
    });
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not generate dynamic UPI QR code.'),
      502
    );
  }

  await admin.from('razorpay_upi_transactions').insert({
    venue_id: params.venueId,
    booking_id: params.bookingId || null,
    receipt_id: params.internalOrderId,
    flow: 'dynamic_qr',
    razorpay_account_id: razorpayAccountId,
    razorpay_qr_id: String(data.id),
    amount_paise: params.amountPaise,
    currency: 'INR',
    status: 'created',
    qr_image_url: typeof data.image_url === 'string' ? data.image_url : null,
    close_by: new Date(closeBy * 1000).toISOString(),
  });

  return {
    id: String(data.id),
    imageUrl: typeof data.image_url === 'string' ? data.image_url : null,
    status: typeof data.status === 'string' ? data.status : 'active',
    closeBy,
    amountPaise: params.amountPaise,
  };
}

/**
 * Closes an unpaid Dynamic UPI QR code on the sub-merchant's Razorpay account.
 */
export async function closeSubMerchantDynamicQr(params: {
  venueId: string;
  qrId: string;
}): Promise<{ id: string; status: string }> {
  const { accessToken } = await getValidSubMerchantToken(params.venueId);
  const res = await fetch(`${RAZORPAY_API_BASE}/payments/qr_codes/${encodeURIComponent(params.qrId)}/close`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new RazorpayPartnerError(
      'PROVIDER_ERROR',
      sanitizeRazorpayError(data, 'Could not close QR code.'),
      502
    );
  }
  const admin = supabaseAdminClient();
  await admin
    .from('razorpay_upi_transactions')
    .update({ status: 'closed', updated_at: new Date().toISOString() })
    .eq('razorpay_qr_id', params.qrId);

  return { id: String(data.id || params.qrId), status: String(data.status || 'closed') };
}
