import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { PaymentSetupForm } from '@/components/owner/PaymentSetupForm';
import { PaymentGatewaySelectorCard } from '@/components/owner/PaymentGatewaySelectorCard';
import { type RazorpayConnectionSummary } from '@/components/owner/RazorpayConnectCard';
import { RazorpayOnboardingCard } from '@/components/owner/RazorpayOnboardingCard';
import { getRazorpayPartnerConfig } from '@/lib/payments/razorpay-partner';
import {
  getVenueGatewaySummary,
  getVenueSubMerchantPhonePeSummary,
} from '@/lib/payments/merchant-gateways/router';
import {
  isDirectMerchantPgEnabled,
  isDirectMerchantProviderEnabled,
} from '@/lib/payments/merchant-gateways/types';
import { resolveAppUrl } from '@/lib/app-url';
import {
  getAggregatorAccountSummary,
  getRazorpayAggregatorConfig,
} from '@/lib/payments/razorpay-aggregator';

export const metadata = { title: 'Payment & payout setup', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PaymentSetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ razorpay?: string; razorpay_error?: string }>;
}) {
  const [{ venueId }, sp] = await Promise.all([params, searchParams]);
  const { role, user } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/payments/setup`);
  let data: unknown = null;
  let rzpConnection: RazorpayConnectionSummary = { status: 'disconnected', razorpayAccountId: null };
  let venuePrefill: Record<string, any> | null = null;

  const supabase = await supabaseServerReadClient();
  const [venueRes, aggregatorAccount, gatewaySummary, phonepeSubMerchant] = await Promise.all([
    supabase
      .from('venues')
      .select('name, public_phone, address, city, state, pincode')
      .eq('id', venueId)
      .maybeSingle(),
    getAggregatorAccountSummary(venueId),
    getVenueGatewaySummary(venueId),
    getVenueSubMerchantPhonePeSummary(venueId),
  ]);
  venuePrefill = (venueRes.data as Record<string, any> | null) || null;

  if (isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const [upiRes, rzpRes] = await Promise.all([
        admin
          .from('venue_payment_accounts')
          .select('upi_vpa, upi_payee_name, kyc_status, account_status')
          .eq('venue_id', venueId)
          .eq('provider', 'upi_qr')
          .maybeSingle(),
        admin
          .from('sub_merchant_razorpay_accounts')
          .select('status, razorpay_account_id, token_expires_at, public_token, last_refresh_error, updated_at')
          .eq('venue_id', venueId)
          .maybeSingle(),
      ]);
      data = upiRes.data;
      if (rzpRes.data) {
        rzpConnection = {
          status: rzpRes.data.status as RazorpayConnectionSummary['status'],
          razorpayAccountId: rzpRes.data.razorpay_account_id || null,
          tokenExpiresAt: rzpRes.data.token_expires_at || null,
          hasPublicToken: Boolean(rzpRes.data.public_token),
          lastRefreshError: (rzpRes.data as { last_refresh_error?: string | null }).last_refresh_error || null,
          updatedAt: rzpRes.data.updated_at || null,
        };
      }
    } catch {
      data = null;
    }
  } else {
    const result = await supabase
      .from('venue_payment_accounts')
      .select('upi_vpa, upi_payee_name, kyc_status, account_status')
      .eq('venue_id', venueId)
      .eq('provider', 'upi_qr')
      .maybeSingle();
    data = result.data;
  }

  const row = data as
    | {
        upi_vpa?: string | null;
        upi_payee_name?: string | null;
        kyc_status?: string | null;
        account_status?: string | null;
      }
    | null;
  const oauthConfigured = getRazorpayPartnerConfig().configured;
  const aggregatorConfigured = getRazorpayAggregatorConfig().configured;

  const oauthConnectedBanner = sp.razorpay === 'connected';
  const oauthErrorBanner = typeof sp.razorpay_error === 'string' && sp.razorpay_error.trim() ? sp.razorpay_error.trim() : null;

  return (
    <div className="max-w-3xl space-y-6">
      {oauthConnectedBanner ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-3 text-xs font-semibold text-primary">
          Razorpay account connected successfully. Online UPI payments will now settle directly into your bank account.
        </div>
      ) : null}
      {oauthErrorBanner ? (
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-semibold text-destructive">
          {oauthErrorBanner === 'app_mode_mismatch'
            ? 'Razorpay Partner App mode mismatch: Server RAZORPAY_CLIENT_ID and RAZORPAY_CLIENT_SECRET are set to Development (Test) keys while Razorpay OAuth connected in Live mode. Replace them in Vercel with your Production OAuth Client ID and Secret from Razorpay Partner Dashboard -> Applications, then reconnect Razorpay.'
            : oauthErrorBanner === 'missing_state' || oauthErrorBanner === 'invalid_state'
              ? 'Razorpay OAuth security state did not validate (your session cookie may have cleared or the connect link was opened on a different domain). Click Connect with Razorpay below to start a fresh connection.'
              : oauthErrorBanner === 'state_expired'
                ? 'That Razorpay authorization link expired after 15 minutes. Click Connect with Razorpay below to try again.'
                : oauthErrorBanner === 'missing_code'
                  ? 'Razorpay redirected back without an authorization code. Please approve access on Razorpay and try again.'
                  : oauthErrorBanner === 'session_mismatch'
                    ? 'Sign in with the same BookTurfly owner account that started the Razorpay connection, then reconnect below.'
                    : `Could not complete Razorpay connection (${oauthErrorBanner.replace(/_/g, ' ')}). Please try again or contact support.`}
        </div>
      ) : null}
      <RazorpayOnboardingCard
        venueId={venueId}
        canEdit={role === 'owner'}
        returnTo={`/owner/venues/${venueId}/payments/setup`}
        oauthConfigured={oauthConfigured}
        aggregatorConfigured={aggregatorConfigured}
        oauthConnection={rzpConnection}
        aggregatorAccount={aggregatorAccount}
        isActiveGateway={gatewaySummary.provider === 'RAZORPAY'}
        prefill={{
          businessName: venuePrefill?.name || '',
          ownerName: user.full_name || '',
          email: user.email || '',
          phone: venuePrefill?.public_phone || '',
          street: venuePrefill?.address || '',
          city: venuePrefill?.city || '',
          state: venuePrefill?.state || '',
          postalCode: venuePrefill?.pincode || '',
        }}
      />
      <PaymentGatewaySelectorCard
        venueId={venueId}
        canEdit={role === 'owner'}
        appUrl={resolveAppUrl()}
        initialSummary={gatewaySummary}
        initialPhonePeSubMerchant={phonepeSubMerchant}
        prefill={{
          businessName: venuePrefill?.name || '',
          ownerName: user.full_name || '',
          email: user.email || '',
          phone: venuePrefill?.public_phone || '',
        }}
        directPgEnabled={isDirectMerchantPgEnabled()}
        phonepeEnabled={isDirectMerchantProviderEnabled('PHONEPE')}
        paytmEnabled={isDirectMerchantProviderEnabled('PAYTM')}
      />
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-xs font-bold text-muted-foreground">
          Manual UPI ID fallback (optional)
        </summary>
        <div className="mt-4">
          <PaymentSetupForm
            venueId={venueId}
            canEdit={role === 'owner'}
            account={
              row
                ? {
                    upiVpa: row.upi_vpa || null,
                    payeeName: row.upi_payee_name || null,
                    kycStatus: row.kyc_status || 'pending',
                    accountStatus: row.account_status || 'pending',
                  }
                : null
            }
          />
        </div>
      </details>
    </div>
  );
}
