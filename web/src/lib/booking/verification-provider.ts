import { createPhoneVerificationProvider } from '@/lib/verification';
import type { PhoneVerificationProvider } from '@/lib/verification/phone';

let cached: PhoneVerificationProvider | null = null;

export function bookingVerificationProvider(): PhoneVerificationProvider {
  if (!cached) cached = createPhoneVerificationProvider();
  return cached;
}
