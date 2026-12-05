import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { logServerFailure, publicErrorResponse, zodIssues } from '@/lib/security/public-error';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { VENUE_ARCHETYPE_IDS, VENUE_ARCHETYPES } from '@/lib/venue-templates/archetypes';

const quickLaunchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(60),
  locality: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).default('Maharashtra'),
  sports: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
  startingPriceRupees: z.number().int().min(100).max(50000),
  weekendPriceRupees: z.number().int().min(100).max(50000),
  templateId: z.enum(VENUE_ARCHETYPE_IDS),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  courtsCount: z.number().int().min(1).max(6),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
  groundSize: z.string().trim().max(40).optional(),
  roofHeight: z.string().trim().max(40).optional(),
  turfSurface: z.string().trim().max(40).optional(),
  facilities: z.array(z.string().trim().min(1).max(40)).max(16).default([]),
});

const FACILITY_KEY_MAP: Record<string, string> = {
  Floodlights: 'floodlights',
  Parking: 'parking',
  'Drinking Water': 'water',
  Washroom: 'washrooms',
  'Covered Roof': 'covered',
};

const ARCHETYPE_LEGACY_TEMPLATE_MAP: Record<string, string> = {
  'floodlight-pro': 'stadium-night',
  'pavilion-club': 'classic-cricket',
  'urban-cage': 'big-type',
  'court-precision': 'minimal-clean',
  'sunday-league': 'fresh-pitch',
  'arena-ticket': 'stadium-night',
  'sunset-social': 'fresh-pitch',
  'express-counter': 'court-pop',
};

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'owner_quick_launch'), 12, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(req, { code: 'unauthorized', status: 401 });
  }

  const parsed = quickLaunchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const v = parsed.data;
  const venueId = randomUUID();
  const weekdayPaise = v.startingPriceRupees * 100;
  const weekendPaise = v.weekendPriceRupees * 100;
  const amenities = v.facilities.map((label) => ({
    key: FACILITY_KEY_MAP[label] || label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    label,
    icon: 'CheckCircle2',
    available: true,
  }));

  const { error: venueError } = await supabase.from('venues').insert({
    id: venueId,
    owner_user_id: auth.user.id,
    name: v.name,
    slug: v.slug,
    locality: v.locality,
    city: v.city,
    state: v.state,
    address: `${v.locality}, ${v.city}`,
    public_email: auth.user.email || null,
    sports: v.sports,
    amenities,
    theme_color: v.accentColor,
    starting_price_paise: Math.min(weekdayPaise, weekendPaise),
    status: 'draft',
    verified: false,
    featured: false,
  } as never);

  if (venueError) {
    const conflict = venueError.code === '23505';
    if (!conflict) {
      logServerFailure(req, 'quick_launch_venue_failed', { code: venueError.code });
    }
    return publicErrorResponse(req, {
      code: conflict ? 'conflict' : 'invalid_request',
      status: conflict ? 409 : 400,
    });
  }

  await supabase.from('venue_members').insert({
    venue_id: venueId,
    user_id: auth.user.id,
    role: 'owner',
  } as never);

  const courtsPayload = Array.from({ length: v.courtsCount }).map((_, idx) => ({
    venue_id: venueId,
    name: `Court ${idx + 1}`,
    supported_sports: v.sports,
    default_duration_minutes: 60,
    is_active: true,
  }));
  await supabase.from('courts').insert(courtsPayload as never);

  const hoursPayload = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    venue_id: venueId,
    weekday,
    open_time: v.openTime,
    close_time: v.closeTime,
    is_closed: false,
  }));
  await supabase.from('operating_hours').insert(hoursPayload as never);

  await supabase.from('price_rules').insert([
    {
      venue_id: venueId,
      name: 'Weekday rate',
      rule_type: 'weekday',
      days_of_week: [1, 2, 3, 4, 5],
      price_per_hour_paise: weekdayPaise,
      priority: 100,
    },
    {
      venue_id: venueId,
      name: 'Weekend rate',
      rule_type: 'weekend',
      days_of_week: [0, 6],
      price_per_hour_paise: weekendPaise,
      priority: 100,
    },
    {
      venue_id: venueId,
      name: 'Default rate',
      rule_type: 'default',
      price_per_hour_paise: weekdayPaise,
      priority: 0,
    },
  ] as never);

  const archetype = VENUE_ARCHETYPES[v.templateId];
  const brandingConfig = {
    templateId: ARCHETYPE_LEGACY_TEMPLATE_MAP[v.templateId] || 'stadium-night',
    archetypeId: v.templateId,
    template_id: v.templateId,
    accent: v.accentColor,
    mode: archetype.mode,
    proSpecs: {
      groundSize: v.groundSize || undefined,
      roofHeight: v.roofHeight || undefined,
      turfSurface: v.turfSurface || undefined,
    },
    content: {
      facilities: v.facilities,
    },
  };

  const { data: version } = await supabase.rpc('save_branding_draft', {
    p_venue_id: venueId,
    p_config: brandingConfig,
  });
  const versionId = (Array.isArray(version) ? version[0] : version)?.id;
  if (versionId) {
    await supabase.rpc('publish_branding', { p_venue_id: venueId, p_version_id: versionId });
  }

  return NextResponse.json(
    {
      data: {
        venueId,
        slug: v.slug,
        subdomainUrl: `https://${v.slug}.bookturfly.in`,
        dashboardUrl: `/owner/venues/${venueId}`,
      },
      error: null,
    },
    { status: 201 }
  );
}
