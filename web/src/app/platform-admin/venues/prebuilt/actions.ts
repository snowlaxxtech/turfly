'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requirePlatformAdmin } from '@/lib/auth/guards';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { resolveAppUrl } from '@/lib/app-url';
import { sendTransactionalEmail } from '@/lib/notifications/email';
import { notifyIndexNowForVenue } from '@/lib/seo/indexnow';

export interface PrebuiltVenueActionState {
  ok?: boolean;
  error?: string;
  venueId?: string;
  slug?: string;
  claimUrl?: string;
  emailSent?: boolean;
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function createPrebuiltTurfAction(
  _prev: PrebuiltVenueActionState | null,
  formData: FormData
): Promise<PrebuiltVenueActionState> {
  const adminUser = await requirePlatformAdmin('/platform-admin/venues/prebuilt');
  if (!isServiceRoleConfigured()) {
    return { error: 'Server service role is not configured.' };
  }

  const name = String(formData.get('name') || '').trim();
  const rawSlug = String(formData.get('slug') || '').trim();
  const slug = slugify(rawSlug || name);
  const city = String(formData.get('city') || '').trim();
  const locality = String(formData.get('locality') || '').trim();
  const address = String(formData.get('address') || '').trim() || `${locality}, ${city}`;
  const phone = String(formData.get('phone') || '').trim();
  const invitedEmail = String(formData.get('invited_email') || '').trim().toLowerCase();
  const courtCount = Math.max(1, Math.min(6, Number(formData.get('court_count') || 1) || 1));
  const priceRupees = Math.max(200, Math.min(20000, Number(formData.get('price_rupees') || 1000) || 1000));
  const sport = String(formData.get('sport') || 'box-cricket').trim() || 'box-cricket';
  const coverImage = String(formData.get('cover_image') || '').trim();

  if (name.length < 2 || !slug || !city) {
    return { error: 'Enter turf name, slug, and city.' };
  }

  const admin = supabaseAdminClient();
  const { data: createdVenue, error: venueErr } = await admin
    .from('venues')
    .insert({
      name,
      slug,
      city,
      locality: locality || city,
      state: 'Maharashtra',
      address,
      public_phone: phone || null,
      contact_phone: phone || null,
      whatsapp_number: phone || null,
      sports: [sport],
      starting_price_paise: priceRupees * 100,
      cover_image: /^https?:\/\//i.test(coverImage) ? coverImage : null,
      status: 'approved',
      verified: true,
      is_claimed: false,
      is_prebuilt_demo: true,
      claim_invited_email: invitedEmail || null,
      published_at: new Date().toISOString(),
    })
    .select('id, slug, name')
    .single();

  if (venueErr || !createdVenue) {
    if (venueErr?.code === '23505') {
      return { error: `Subdomain "${slug}" is already taken. Choose another slug.` };
    }
    return { error: venueErr?.message || 'Could not create pre-built turf.' };
  }

  const venueId = (createdVenue as { id: string }).id;

  // Assign temporary admin owner so admin can preview/manage before transfer
  await admin.from('venue_members').upsert(
    { venue_id: venueId, user_id: adminUser.id, role: 'owner' },
    { onConflict: 'venue_id,user_id' }
  );

  // Create default courts (Court A, Court B, ...)
  const courtRows = Array.from({ length: courtCount }, (_, idx) => ({
    venue_id: venueId,
    name: `Court ${String.fromCharCode(65 + idx)}`,
    supported_sports: [sport],
    default_duration_minutes: 60,
    is_active: true,
  }));
  await admin.from('courts').insert(courtRows);

  // Create default 6 AM - 11 PM operating hours for all 7 days
  const hourRows = Array.from({ length: 7 }, (_, weekday) => ({
    venue_id: venueId,
    weekday,
    open_time: '06:00:00',
    close_time: '23:00:00',
    is_closed: false,
  }));
  await admin.from('operating_hours').insert(hourRows);

  // Mint single-use 7-day claim token
  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();

  await admin.from('venue_claim_tokens').insert({
    venue_id: venueId,
    token_hash: tokenHash,
    invited_email: invitedEmail || null,
    expires_at: expiresAt,
    created_by: adminUser.id,
  });

  const claimUrl = `${resolveAppUrl().replace(/\/+$/, '')}/claim/${rawToken}`;
  let emailSent = false;
  if (invitedEmail && invitedEmail.includes('@')) {
    const emailRes = await sendTransactionalEmail({
      to: invitedEmail,
      subject: `Your BookTurfly booking website for ${name} is ready to claim`,
      text: [
        `Hello ${name} team,`,
        ``,
        `We pre-built your direct booking website and live slot calendar on BookTurfly (0% commission).`,
        `Claim ownership in one click (valid for 7 days):`,
        claimUrl,
        ``,
        `BookTurfly Team`,
      ].join('\n'),
      idempotencyKey: `claim-invite:${venueId}:${tokenHash.slice(0, 12)}`,
    }).catch(() => ({ sent: false }));
    emailSent = Boolean(emailRes.sent);
  }

  revalidatePath('/platform-admin/venues');
  revalidatePath('/venues');
  void notifyIndexNowForVenue(slug);

  return {
    ok: true,
    venueId,
    slug,
    claimUrl,
    emailSent,
  };
}

export async function generateClaimLinkForVenueAction(venueId: string, invitedEmail?: string) {
  const adminUser = await requirePlatformAdmin('/platform-admin/venues');
  if (!isServiceRoleConfigured()) {
    return { error: 'Server service role is not configured.' };
  }
  const admin = supabaseAdminClient();
  const { data: venue } = await admin
    .from('venues')
    .select('id, name, slug')
    .eq('id', venueId)
    .maybeSingle();
  if (!venue) return { error: 'Venue not found.' };

  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();

  const { error } = await admin.from('venue_claim_tokens').insert({
    venue_id: venueId,
    token_hash: tokenHash,
    invited_email: invitedEmail?.trim().toLowerCase() || null,
    expires_at: expiresAt,
    created_by: adminUser.id,
  });
  if (error) return { error: 'Could not generate claim token.' };

  const claimUrl = `${resolveAppUrl().replace(/\/+$/, '')}/claim/${rawToken}`;
  return { ok: true, claimUrl };
}
