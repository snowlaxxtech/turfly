import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { getEnv } from '@/lib/env-init';
import { paymentProvider } from '@/lib/payments/adapter';
import { getRazorpayPartnerConfig } from '@/lib/payments/razorpay-partner';
import {
  getAggregatorAccountSummary,
  getRazorpayAggregatorConfig,
} from '@/lib/payments/razorpay-aggregator';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { wizardStepFromDraft } from '@/lib/onboarding/steps';
import { isCurrentOwnerTermsVersion } from '@/lib/legal/owner-terms';
import OnboardingWizard from '@/components/owner/OnboardingWizard';

export const metadata = { title: 'Venue onboarding' };
export const dynamic = 'force-dynamic';

export default async function OwnerOnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: startNew } = await searchParams;
  const { user } = await requireOwner(startNew ? '/owner/onboarding?new=1' : '/owner/onboarding');
  const supabase = await supabaseServerReadClient();
  const { data: authData } = await supabase.auth.getUser();
  const emailVerified = Boolean(authData.user?.email_confirmed_at);

  const [accountRes, businessRes, draftRes, phoneRes] = await Promise.all([
    supabase.from('owner_accounts').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('owner_businesses').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('venue_onboarding_drafts').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc('owner_phone_status'),
  ]);

  const loadError = accountRes.error || businessRes.error || draftRes.error;

  if (loadError) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
          <div className="rounded-2xl border border-destructive/25 bg-card p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
                <AlertCircle className="size-5" />
              </span>
              <div>
                <h1 className="font-display text-xl font-bold text-foreground">We couldn&apos;t load your draft</h1>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Your saved onboarding data is still in BookTurfly, but this page could not read it just now.
                  Retry the page; if it keeps failing, contact support before starting again so you do not create a duplicate venue.
                </p>
                <p className="mt-2 break-all rounded-lg bg-muted px-3 py-2 font-mono text-[10px] text-muted-foreground">
                  {loadError.message}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/owner/onboarding"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-black text-primary-foreground"
                  >
                    Retry <ArrowRight className="size-3.5" />
                  </Link>
                  <Link
                    href="/owner/dashboard"
                    className="inline-flex h-11 items-center rounded-xl border border-border px-4 text-xs font-bold text-foreground"
                  >
                    Owner dashboard
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const account = (accountRes.data as any) || null;
  const metadataVersion = authData.user?.user_metadata?.terms_version;
  const termsAccepted =
    Boolean(account?.terms_accepted_at) && isCurrentOwnerTermsVersion(account?.terms_version);

  if (!termsAccepted) {
    // A signup accepted in the email-confirmation flow is stored in auth
    // metadata. Copy it into the owner account before deciding to gate.
    if (isCurrentOwnerTermsVersion(metadataVersion)) {
      const recorded = await supabase.rpc('record_owner_terms_acceptance', {
        p_version: metadataVersion,
        p_source: 'onboarding_metadata',
      });
      if (recorded.error) {
        redirect(`/owner/terms?next=${encodeURIComponent('/owner/onboarding')}${startNew ? '&new=1' : ''}`);
      }
    } else {
      redirect(`/owner/terms?next=${encodeURIComponent('/owner/onboarding')}${startNew ? '&new=1' : ''}`);
    }
  }

  const businessRow = (businessRes.data as any) || null;
  const draft = (draftRes.data as any) || null;
  const phoneStatus = (Array.isArray(phoneRes.data) ? phoneRes.data[0] : phoneRes.data) as { verified?: boolean; phone?: string | null } | null;
  const phone = { verified: Boolean(phoneStatus?.verified), phone: phoneStatus?.phone || account?.phone || null };

  const activeDraft = draft?.status === 'in_progress' ? draft : null;
  const submitted = Boolean(draft && ['submitted', 'published'].includes(draft.status) && !startNew);
  const displayDraft = activeDraft || (submitted ? draft : null);
  const venueId = (displayDraft?.venue_id as string | undefined) || null;

  let venue: any = null;
  if (venueId) {
    const { data } = await supabase
      .from('venues')
      .select('id, name, slug, status, lat, lng, google_maps_url, google_business_url, google_business_status, payment_policy, advance_percent, cover_image, logo_url, gallery_images, amenities')
      .eq('id', venueId)
      .maybeSingle();
    venue = data || null;
  }

  let reviewUrl: string | null = null;
  let paymentAccountStatus: string | null = null;
  let razorpayConnection: {
    status: 'active' | 'revoked' | 'expired' | 'disconnected';
    razorpayAccountId: string | null;
    updatedAt?: string | null;
  } = { status: 'disconnected', razorpayAccountId: null };
  if (venueId) {
    const [reviewRes, paymentRes] = await Promise.all([
      supabase.from('review_settings').select('google_review_url').eq('venue_id', venueId).maybeSingle(),
      supabase.from('venue_payment_accounts').select('kyc_status, is_default').eq('venue_id', venueId).limit(1).maybeSingle(),
    ]);
    reviewUrl = (reviewRes.data as any)?.google_review_url || null;
    paymentAccountStatus = (paymentRes.data as any)?.kyc_status || null;
    if (isServiceRoleConfigured()) {
      try {
        const admin = supabaseAdminClient();
        const { data: rzpRow } = await admin
          .from('sub_merchant_razorpay_accounts')
          .select('status, razorpay_account_id, updated_at')
          .eq('venue_id', venueId)
          .maybeSingle();
        if (rzpRow) {
          razorpayConnection = {
            status: rzpRow.status as 'active' | 'revoked' | 'expired' | 'disconnected',
            razorpayAccountId: rzpRow.razorpay_account_id || null,
            updatedAt: rzpRow.updated_at || null,
          };
        }
      } catch {
        // Non-fatal if migration not applied yet
      }
    }
  }

  const razorpayAggregatorAccount = venueId
    ? await getAggregatorAccountSummary(venueId)
    : {
        status: 'not_started' as const,
        razorpayAccountId: null,
        razorpayProductId: null,
        legalBusinessName: null,
        beneficiaryName: null,
        bankAccountLast4: null,
        bankIfsc: null,
        requirements: [],
        onboardingUrl: getRazorpayAggregatorConfig().onboardingUiUrl,
        updatedAt: null,
      };
  const provider = paymentProvider();
  const razorpayOAuthConfigured = getRazorpayPartnerConfig().configured;
  const razorpayAggregatorConfigured = getRazorpayAggregatorConfig().configured;
  const onlinePaymentsEnabled =
    (provider.configured && paymentAccountStatus === 'verified') ||
    razorpayConnection.status === 'active' ||
    razorpayAggregatorAccount.status === 'activated';
  const { env } = getEnv();
  let inferredRootDomain = env.ROOT_DOMAIN || '';
  if (!inferredRootDomain) {
    try {
      const appHost = new URL(process.env.NEXT_PUBLIC_APP_URL || '').hostname.toLowerCase().replace(/^www\./, '');
      if (appHost && appHost !== 'localhost' && !appHost.endsWith('.localhost')) {
        inferredRootDomain = appHost;
      }
    } catch {
      // ignore invalid URL
    }
  }
  const rootDomain = inferredRootDomain || 'bookturfly.in';

  const business = {
    owner_name: user.full_name,
    business_name: businessRow?.business_name || account?.business_name || '',
    legal_name: businessRow?.legal_name || '',
    business_type: businessRow?.business_type || account?.business_type || 'proprietorship',
    contact_phone: (businessRow?.contact_phone || account?.phone || '').replace('+91', ''),
    language: businessRow?.language || 'en',
  };

  const payload = displayDraft?.payload || {};

  return (
    <OnboardingWizard
      initial={{
        step: activeDraft ? wizardStepFromDraft(activeDraft) : 1,
        payload,
        venue: venue || null,
        business,
        phone,
        email: user.email,
        emailVerified,
        rootDomain,
        submitted,
        onlinePaymentsEnabled,
        paymentAccountStatus,
        razorpayConnection,
        razorpayOAuthConfigured,
        razorpayAggregatorAccount,
        razorpayAggregatorConfigured,
        reviewUrl,
      }}
    />
  );
}
