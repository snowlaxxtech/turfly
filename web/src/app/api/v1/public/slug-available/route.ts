import { NextResponse } from 'next/server';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { publicErrorResponse } from '@/lib/security/public-error';
import { supabaseAdminClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { supabaseServerReadClient } from '@/lib/supabase/clients';

const RESERVED_SLUGS = new Set([
  'www',
  'api',
  'app',
  'admin',
  'platform-admin',
  'owner',
  'staff',
  'account',
  'booking',
  'demo',
  'blog',
  'compare',
  'onboarding',
  'get-started',
  'tools',
  'mail',
  'support',
  'help',
  'static',
  'cdn',
]);

function normalizeVenueSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'public_slug_check'), 60, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const url = new URL(req.url);
  const rawSlug = url.searchParams.get('slug') || '';
  const slug = normalizeVenueSlug(rawSlug);

  if (slug.length < 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json({
      slug,
      available: false,
      reason: 'Use at least 3 lowercase letters, numbers, or hyphens.',
    });
  }

  if (RESERVED_SLUGS.has(slug)) {
    return NextResponse.json({
      slug,
      available: false,
      reason: 'This subdomain is reserved.',
    });
  }

  const supabase = isServiceRoleConfigured()
    ? supabaseAdminClient()
    : await supabaseServerReadClient();

  const { data, error } = await supabase
    .from('venues')
    .select('id')
    .eq('slug', slug)
    .limit(1)
    .maybeSingle();

  if (error) {
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }

  return NextResponse.json({
    slug,
    available: !data,
    reason: data ? 'This subdomain is already taken.' : null,
  });
}
