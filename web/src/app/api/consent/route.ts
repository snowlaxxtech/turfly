import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  createConsent,
  serializeConsent,
} from '@/lib/consent/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  analytics: z.boolean(),
  marketing: z.boolean(),
}).strict();

const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ data: null, error: { code: 'invalid_json' } }, { status: 400, headers: NO_STORE });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ data: null, error: { code: 'invalid_consent' } }, { status: 400, headers: NO_STORE });
  }

  const response = NextResponse.json({ data: createConsent(parsed.data.analytics, parsed.data.marketing) }, { headers: NO_STORE });
  response.cookies.set({
    name: CONSENT_COOKIE,
    value: serializeConsent(createConsent(parsed.data.analytics, parsed.data.marketing)),
    path: '/',
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: CONSENT_MAX_AGE_SECONDS,
  });
  return response;
}
