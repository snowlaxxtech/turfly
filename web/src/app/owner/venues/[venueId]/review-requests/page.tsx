import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { resolveReviewUrl } from '@/lib/reviews';
import QRCode from 'qrcode';
import ReviewRequestsManager from '@/components/owner/ReviewRequestsManager';

export const metadata = { title: 'Review requests' };
export const dynamic = 'force-dynamic';

export default async function ReviewRequestsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/review-requests`);
  const supabase = await supabaseServerReadClient();

  const [settingsResult, eligibleResult, recentResult] = await Promise.all([
    supabase.from('review_settings').select('*').eq('venue_id', venueId).maybeSingle(),
    supabase.rpc('review_eligible_players', { p_venue_id: venueId }),
    supabase.from('review_requests').select('id, booking_id, customer_name, sport_slug, resource_name, status, channel, opened_at, created_at').eq('venue_id', venueId).order('created_at', { ascending: false }).limit(25),
  ]);

  const moduleReady = !(
    settingsResult.error?.code === '42P01' ||
    settingsResult.error?.code === 'PGRST202' ||
    eligibleResult.error?.code === '42P01' ||
    eligibleResult.error?.code === 'PGRST202'
  );
  const settings = (settingsResult.data as any) || null;
  const eligible = eligibleResult.error ? [] : ((eligibleResult.data as any[]) || []);
  const recent = recentResult.error ? [] : ((recentResult.data as any[]) || []);
  const reviewUrl = resolveReviewUrl({
    googleReviewUrl: settings?.google_review_url,
    placeId: settings?.place_id,
  }).url;
  const qrDataUrl = reviewUrl
    ? await QRCode.toDataURL(reviewUrl, { width: 720, margin: 2, color: { dark: '#0B241A', light: '#FFFFFF' } }).catch(() => null)
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Review requests</h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          After a player has actually played, open a friendly pre-filled WhatsApp message with this venue&apos;s Google review link. BookTurfly records “link opened”, never delivery or a review itself.
        </p>
      </div>
      {!moduleReady && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          The review-request database module is not applied in this environment yet. Apply migration `20260308000000_review_requests.sql` before using this page. No fake review data is shown.
        </div>
      )}
      <ReviewRequestsManager
        venueId={venueId}
        settings={settings}
        eligible={eligible}
        recent={recent}
        reviewUrl={reviewUrl}
        qrDataUrl={qrDataUrl}
        moduleReady={moduleReady}
      />
    </div>
  );
}
