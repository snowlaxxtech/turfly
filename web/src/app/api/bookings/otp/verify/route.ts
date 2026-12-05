import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientKey, rateLimitAsync } from '@/lib/ratelimit';
import { bookingVerificationProvider } from '@/lib/booking/verification-provider';
import { signOtpProof, OTP_PROOF_TTL_SECONDS } from '@/lib/booking/otp-proof';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  phone: z.string().trim().min(8).max(20),
  challenge_id: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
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
  const limited = await rateLimitAsync(clientKey(req, 'booking-otp-verify'), 10, 60_000);
  if (!limited.ok) {
    return errorResponse('Too many verification attempts. Try again shortly.', 429, 'rate_limited', limited.retryAfter);
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return errorResponse('Enter the 6 digit code.', 400, 'invalid_code');
  }

  const provider = bookingVerificationProvider();
  if (!provider.configured) {
    return errorResponse('Phone verification is not available right now.', 501, 'not_configured');
  }

  const result = await provider.verifyOtp({
    phone: body.phone,
    challengeId: body.challenge_id,
    code: body.code,
  });

  if (!result.ok) {
    switch (result.error) {
      case 'expired':
        return errorResponse('That code expired. Ask for a new one.', 410, 'expired');
      case 'already_used':
        return errorResponse('That code was already used. Ask for a new one.', 409, 'already_used');
      case 'too_many_attempts':
        return errorResponse('Too many wrong attempts. Ask for a new code.', 429, 'too_many_attempts');
      case 'not_found':
      case 'invalid_challenge':
        return errorResponse('That code is no longer valid. Ask for a new one.', 410, 'invalid_challenge');
      case 'invalid_phone':
        return errorResponse('Enter a valid mobile number.', 400, 'invalid_phone');
      default:
        return errorResponse('That code is not correct.', 400, 'invalid_code');
    }
  }

  const phone = result.phone;
  if (!phone) {
    return errorResponse('Could not verify this number. Try again.', 502, 'provider_error');
  }
  const proof = signOtpProof(phone);
  if (!proof) {
    return errorResponse('Phone verification is not available right now.', 501, 'not_configured');
  }

  return NextResponse.json(
    {
      ok: true,
      proof,
      expires_in_seconds: OTP_PROOF_TTL_SECONDS,
      phone_masked: `${phone.slice(0, 3)} •••• ${phone.slice(-4)}`,
    },
    { headers: NO_STORE }
  );
}
