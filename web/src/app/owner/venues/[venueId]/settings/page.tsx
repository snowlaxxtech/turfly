import Link from 'next/link';
import { Users } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import SettingsForm from '@/components/owner/SettingsForm';
import SubmitForReview from '@/components/owner/SubmitForReview';
import { VenueSportsCard } from '@/components/owner/VenueSportsCard';

export const dynamic = 'force-dynamic';

export default async function VenueSettingsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/settings`);
  const supabase = await supabaseServerReadClient();
  const [venueRes, courtsRes] = await Promise.all([
    supabase
      .from('venues')
      .select(
        'name, tagline, about, cover_image, address, landmark, locality, city, state, pincode, google_place_id, google_maps_url, directions_url, parking_instructions, lat, lng, public_phone, public_email, rain_policy, whatsapp_greeting, gstin, gst_enabled, gst_rate_bps, slug, status, sports',
      )
      .eq('id', venueId)
      .maybeSingle(),
    supabase
      .from('courts')
      .select('id, name, supported_sports')
      .eq('venue_id', venueId)
      .eq('is_active', true)
      .order('name'),
  ]);
  const venue = venueRes.data;
  if (!venue) return <p className="text-sm text-muted-foreground">Venue not found.</p>;

  return (
    <div className="space-y-6 max-w-2xl">
      <SettingsForm venueId={venueId} venue={venue as any} />
      <VenueSportsCard
        venueId={venueId}
        initialSports={((venue as any).sports as string[]) || []}
        courts={((courtsRes.data as any[]) || []).map((court) => ({
          id: court.id,
          name: court.name,
          supported_sports: Array.isArray(court.supported_sports) ? court.supported_sports : [],
        }))}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-sm font-black text-foreground">
            <Users className="size-4 text-primary" aria-hidden />
            Staff &amp; Team Access
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Invite up to 5 managers or caretakers with restricted permissions and view who did what in the audit log.
          </p>
        </div>
        <Link
          href={`/owner/venues/${venueId}/staff`}
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Manage &amp; Invite Staff
        </Link>
      </div>
      <SubmitForReview venueId={venueId} slug={(venue as any).slug} status={(venue as any).status} />
      <WhatsappKit slug={(venue as any).slug} greeting={(venue as any).whatsapp_greeting} />
    </div>
  );
}

function WhatsappKit({ slug, greeting }: { slug: string; greeting: string }) {
  return (
    <div className="p-5 rounded-2xl bg-card border border-border">
      <h2 className="font-black font-display text-foreground text-sm">WhatsApp booking kit</h2>
      <p className="mt-1 text-xs text-muted-foreground">Share this link with players; the QR poster downloads it for print.</p>
      <code className="block mt-2 px-3 py-2 rounded-lg bg-background text-[11px] font-mono text-muted-foreground break-all">/t/{slug}</code>
      <p className="mt-3 text-[11px] text-muted-foreground">Greeting message</p>
      <code className="block mt-1 px-3 py-2 rounded-lg bg-background text-[11px] text-muted-foreground">{greeting}</code>
      <p className="mt-2 text-[10px] text-muted-foreground">Greeting text is editable under Settings (whatsapp_greeting).</p>
    </div>
  );
}
