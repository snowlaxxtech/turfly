import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import SettingsForm from '@/components/owner/SettingsForm';
import SubmitForReview from '@/components/owner/SubmitForReview';

export const dynamic = 'force-dynamic';

export default async function VenueSettingsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/settings`);
  const supabase = await supabaseServerReadClient();
  const { data: venue } = await supabase
    .from('venues')
    .select(
      'name, tagline, about, cover_image, address, landmark, locality, city, state, pincode, google_place_id, google_maps_url, directions_url, parking_instructions, lat, lng, public_phone, public_email, rain_policy, whatsapp_greeting, gstin, gst_enabled, gst_rate_bps, slug, status',
    )
    .eq('id', venueId)
    .maybeSingle();
  if (!venue) return <p className="text-sm text-muted-foreground">Venue not found.</p>;

  return (
    <div className="space-y-6 max-w-2xl">
      <SettingsForm venueId={venueId} venue={venue as any} />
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
