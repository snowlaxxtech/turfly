#!/usr/bin/env node
/**
 * Deterministic dev server for Playwright.
 *
 * If the configured Supabase project already has a public venue, the normal
 * `next dev` server is started and the E2E suite runs against live data.
 *
 * If it does not (the usual case for a clean local project), this script starts
 * a tiny in-process Supabase REST fixture and points the app at it. The fixture
 * exposes one approved venue (`gamepoint-arena`) with courts, hours and prices.
 * `/api/slots` is still intercepted per-test with `page.route`, so no booking
 * inventory is ever written to a database.
 *
 * The fixture is only used by the local Playwright web server. It is never
 * loaded by the application build and it never receives secrets.
 */
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 3000);
const appUrl = `http://localhost:${port}`;
const mockVenueSlug = 'gamepoint-arena';

try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch {
  // .env.local is optional; next dev will read it too.
}

const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const COURT_ONE = '22222222-2222-4222-8222-222222222222';
const COURT_TWO = '33333333-3333-4333-8333-333333333333';
const CREATED_AT = '2026-01-01T00:00:00.000Z';

const venue = {
  id: VENUE_ID,
  slug: mockVenueSlug,
  name: 'GamePoint Arena',
  status: 'approved',
  tagline: 'Premium 5-a-side and 7-a-side football with stadium lighting.',
  about:
    'A deterministic E2E fixture venue. Availability is mocked per test; no real booking is created.',
  locality: 'Velachery',
  city: 'Chennai',
  state: 'Tamil Nadu',
  address: 'Plot 42, Bypass Road, Velachery 600042',
  google_maps_url: 'https://maps.google.com/?q=Velachery+Chennai',
  lat: 12.975,
  lng: 80.221,
  rating: 4.6,
  review_count: 12,
  starting_price_paise: 80000,
  cover_image: '/demo/arena.svg',
  gallery_images: ['/demo/arena.svg'],
  public_phone: '+91 98765 43210',
  public_email: 'contact@gamepointarena.in',
  amenities: [
    { key: 'floodlights', label: 'Floodlights', icon: 'Sun', available: true },
    { key: 'parking', label: 'Parking', icon: 'Car', available: true },
    { key: 'drinking_water', label: 'Drinking water', icon: 'Droplets', available: true },
  ],
  whatsapp_greeting: 'Hi! I want to book a slot at {venue}.',
  sports: ['football-5', 'football-7', 'box-cricket'],
  cancellation_hours: 4,
  refund_percentage: 100,
  rain_policy: 'Full refund if the match is called off before the session starts.',
  timezone: 'Asia/Kolkata',
  verified: true,
  featured: true,
  theme_color: '#0f5c3a',
  logo_url: null,
  social_links: null,
  seo_title: null,
  seo_description: null,
  published_at: CREATED_AT,
  created_at: CREATED_AT,
};

const courts = [
  {
    id: COURT_ONE,
    venue_id: VENUE_ID,
    name: 'Court 1 (5-a-side)',
    description: null,
    supported_sports: ['football-5', 'box-cricket'],
    default_duration_minutes: 60,
    buffer_minutes: 0,
    is_active: true,
  },
  {
    id: COURT_TWO,
    venue_id: VENUE_ID,
    name: 'Court 2 (7-a-side)',
    description: null,
    supported_sports: ['football-7', 'cricket'],
    default_duration_minutes: 60,
    buffer_minutes: 0,
    is_active: true,
  },
];

const operatingHours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  venue_id: VENUE_ID,
  court_id: null,
  weekday,
  open_time: '06:00',
  close_time: '23:00',
  is_closed: false,
}));

const priceRules = [
  {
    id: '44444444-4444-4444-8444-444444444444',
    venue_id: VENUE_ID,
    court_id: null,
    name: 'Evening Prime Time',
    rule_type: 'peak_hours',
    start_time: '18:00',
    end_time: '23:00',
    price_per_hour_paise: 100000,
    priority: 10,
    is_active: true,
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    venue_id: VENUE_ID,
    court_id: null,
    name: 'Standard Rate',
    rule_type: 'default',
    price_per_hour_paise: 80000,
    priority: 0,
    is_active: true,
  },
];

const branding = [
  {
    venue_id: VENUE_ID,
    published_at: CREATED_AT,
    config: {
      version: 1,
      templateId: 'stadium-night',
      palette: 'floodlight',
      accent: '#c9f16c',
      mode: 'dark',
      fontPair: 'stadium-display',
      radiusStyle: 'sharp',
      heroStyle: 'full-bleed',
      sectionOrder: [
        'hero',
        'live-availability',
        'pricing',
        'courts',
        'facilities',
        'gallery',
        'about',
        'offers',
        'events',
        'coaching',
        'location',
        'reviews',
        'rules',
        'faq',
        'contact',
        'footer',
      ],
      sectionToggles: {
        hero: true,
        'live-availability': true,
        pricing: true,
        courts: true,
        facilities: true,
        gallery: true,
        about: true,
        offers: true,
        events: true,
        coaching: true,
        location: true,
        reviews: true,
        rules: true,
        faq: true,
        contact: true,
        footer: true,
      },
      content: {
        headline: 'GamePoint Arena',
        subheadline: 'Floodlit football and box cricket in Velachery, Chennai.',
        about:
          'GamePoint Arena is a floodlit football and box cricket venue in Velachery, Chennai. Two courts cover five-a-side and seven-a-side football plus box cricket, with evening prime-time lighting, parking and drinking water on site. Book a slot online and pay at the venue or with the payment method shown at checkout.',
        highlights: ['Floodlit pitches', 'Five and seven-a-side', 'Parking on site'],
        facilities: ['Floodlights', 'Parking', 'Drinking water'],
        offers: [],
        events: [],
        coaching: null,
        rules: ['Carry your booking code or pass.', 'Reach the venue ten minutes before your slot.'],
        faq: [
          {
            question: 'Which sports can I book at GamePoint Arena?',
            answer: 'You can book five-a-side football, seven-a-side football and box cricket on the two courts.',
          },
          {
            question: 'Can I pay at the venue?',
            answer: 'Yes. Pay-at-venue is available. Online payment appears when the venue has an active payment account.',
          },
        ],
        seoTitle: 'Football Turf in Velachery, Chennai | GamePoint Arena',
        seoDescription:
          'Book floodlit football and box cricket at GamePoint Arena in Velachery, Chennai. See live slots, clear prices and confirm online.',
        contact: {
          phone: '+91 98765 43210',
          whatsapp: null,
          email: 'contact@gamepointarena.in',
          address: 'Plot 42, Bypass Road, Velachery, Chennai 600042',
          mapsUrl: 'https://maps.google.com/?q=Velachery+Chennai',
        },
      },
      media: {
        logoUrl: null,
        heroImageUrl: '/demo/arena.svg',
        gallery: ['/demo/arena.svg', '/brand/turfly-og.png', '/icons/icon-512.png'],
      },
      social: {},
      language: 'en',
    },
  },
];

function isObjectRequest(req) {
  return String(req.headers.accept || '').includes('application/vnd.pgrst.object+json');
}

function send(req, res, status, body, extraHeaders = {}) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    ...extraHeaders,
  };
  if (isObjectRequest(req) && status === 200 && Array.isArray(body)) {
    if (body.length === 0) {
      res.writeHead(406, headers);
      res.end(JSON.stringify({ code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned' }));
      return;
    }
    body = body[0];
  }
  res.writeHead(status, headers);
  if (req.method === 'HEAD') res.end();
  else res.end(JSON.stringify(body));
}

function filterRows(rows, searchParams) {
  let filtered = rows;
  for (const [key, raw] of searchParams.entries()) {
    if (!['slug', 'id', 'city', 'sport', 'sports', 'venue_id', 'is_active', 'starting_price_paise', 'rating', 'court_id'].includes(key)) continue;
    const value = raw;
    if (value.startsWith('eq.')) {
      const expected = value.slice(3);
      filtered = filtered.filter((row) => String(row[key]) === expected);
    } else if (value.startsWith('gte.')) {
      const expected = Number(value.slice(4));
      filtered = filtered.filter((row) => Number(row[key]) >= expected);
    } else if (value.startsWith('lte.')) {
      const expected = Number(value.slice(4));
      filtered = filtered.filter((row) => Number(row[key]) <= expected);
    } else if (value.startsWith('cs.')) {
      const expected = value.slice(3).replace(/^\{|\}$/g, '').replace(/^"|"$/g, '');
      filtered = filtered.filter((row) => Array.isArray(row[key]) && row[key].includes(expected));
    }
  }
  return filtered;
}

function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname.replace(/\/+$/, '');
  const searchParams = url.searchParams;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,HEAD,OPTIONS',
      'access-control-allow-headers': '*',
    });
    res.end();
    return;
  }

  if (pathname === '/auth/v1/user') {
    send(req, res, 401, { message: 'not signed in' });
    return;
  }

  if (pathname.startsWith('/rest/v1/rpc/')) {
    send(req, res, 200, null);
    return;
  }

  if (!pathname.startsWith('/rest/v1/')) {
    send(req, res, 404, { message: 'not found' });
    return;
  }

  const table = pathname.slice('/rest/v1/'.length);
  let rows;
  switch (table) {
    case 'public_venues':
      rows = [venue];
      break;
    case 'venues':
      rows = [venue];
      break;
    case 'courts':
      rows = courts;
      break;
    case 'operating_hours':
      rows = operatingHours;
      break;
    case 'price_rules':
      rows = priceRules;
      break;
    case 'public_venue_branding':
      rows = branding;
      break;
    case 'reviews':
    case 'platform_roles':
    case 'venue_members':
    case 'owner_accounts':
    case 'profiles':
    default:
      rows = [];
      break;
  }

  const filtered = filterRows(rows, searchParams);
  const total = filtered.length;
  const limit = Number(searchParams.get('limit') || 0);
  const offset = Number(searchParams.get('offset') || 0);
  const paged = limit > 0 ? filtered.slice(offset, offset + limit) : filtered;

  if (req.method === 'HEAD' || searchParams.get('head') === 'true') {
    const headers = {
      'content-type': 'application/json; charset=utf-8',
      'content-range': total > 0 ? `0-${total - 1}/${total}` : '*/0',
      'access-control-allow-origin': '*',
    };
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const headers = total > 0 ? { 'content-range': `0-${total - 1}/${total}` } : { 'content-range': '*/0' };
  send(req, res, 200, paged, headers);
}

async function hasLivePublicVenue() {
  if (process.env.E2E_USE_MOCK_SUPABASE === '1') return false;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !key) return false;
  try {
    const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/public_venues?select=slug&limit=1`, {
      headers: { apikey: key, authorization: `Bearer ${key}`, accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return false;
    const rows = await response.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

async function startMockSupabase() {
  const server = http.createServer(handleRequest);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const mockPort = typeof address === 'object' && address ? address.port : 0;
  return { server, url: `http://127.0.0.1:${mockPort}` };
}

async function main() {
  const live = await hasLivePublicVenue();
  let mock = null;

  if (live) {
    console.log(`[e2e] live public venue data found; starting next dev on ${appUrl}`);
  } else {
    mock = await startMockSupabase();
    process.env.NEXT_PUBLIC_SUPABASE_URL = mock.url;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'e2e-anon-key';
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_APP_URL = appUrl;
    process.env.ROOT_DOMAIN = '';
    process.env.PAYMENT_MODE = 'unconfigured';
    console.log(`[e2e] no public venue found; using mock Supabase fixture at ${mock.url}`);
    console.log(`[e2e] fixture venue: /t/${mockVenueSlug} (slots are mocked per test)`);
  }

  const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  const child = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  });

  let shuttingDown = false;
  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    try { child.kill('SIGTERM'); } catch { /* already gone */ }
    const forceKill = setTimeout(() => {
      try {
        if (process.platform === 'win32' && child.pid) {
          spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          child.kill('SIGKILL');
        }
      } catch { /* already gone */ }
      try { mock?.server.close(); } catch { /* already closed */ }
      process.exit(code);
    }, 2500);
    forceKill.unref?.();
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
  child.on('exit', (code) => {
    if (shuttingDown) return;
    shuttingDown = true;
    try { mock?.server.close(); } catch { /* already closed */ }
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error('[e2e] failed to start the test server:', error);
  process.exit(1);
});
