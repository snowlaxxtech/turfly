import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientIp, clientKey, rateLimitAsync } from '@/lib/ratelimit';
import { bookingVerificationProvider } from '@/lib/booking/verification-provider';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  phone: z.string().trim().min(8).max(20),
});

const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

function errorResponse(message: string, status: number, code: string, retryAfter?: number) {
  return NextResponse.json(
    { error: message, code },
    {
      status,
      headers: {
        ...NO_STORE,
        ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}),
      },
    }
  );
}

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'booking-otp-request'), 5, 60_000);
  if (!limited.ok) {
    return errorResponse('Too many code requests. Try again shortly.', 429, 'rate_limited', limited.retryAfter);
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return errorResponse('Enter a valid mobile number.', 400, 'invalid_phone');
  }

  const provider = bookingVerificationProvider();
  if (!provider.configured) {
    return errorResponse('Phone verification is not available right now.', 501, 'not_configured');
  }

  const result = await provider.sendOtp({ phone: body.phone, ip: clientIp(req) });
  if (!result.ok) {
    switch (result.error) {
      case 'invalid_phone':
        return errorResponse('Enter a valid 10 digit mobile number.', 400, 'invalid_phone');
      case 'cooldown':
        return errorResponse(
          'Wait a moment before asking for another code.',
          429,
          'cooldown',
          result.retryAfterSeconds
        );
      case 'rate_limited':
        return errorResponse(
          'Too many codes requested for this number. Try again later.',
          429,
          'rate_limited',
          result.retryAfterSeconds
        );
      default:
        return errorResponse('Could not send the code. Try again.', 502, 'provider_error');
    }
  }

  return NextResponse.json(
    {
      ok: true,
      challenge_id: result.challengeId,
      expires_at: result.expiresAt ? new Date(result.expiresAt).toISOString() : null,
      resend_after_seconds: result.resendAfterSeconds ?? 30,
      phone_masked: result.phoneMasked || null,
      development_only:
        process.env.NODE_ENV !== 'production' && result.developmentOnly === true,
      dev_code:
        process.env.NODE_ENV !== 'production' && result.developmentOnly ? result.devCode : undefined,
    },
    { headers: NO_STORE }
  );
}
