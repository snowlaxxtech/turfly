-- pgcrypto lives in Supabase's `extensions` schema. Functions with a fixed
-- `search_path = public` could not resolve digest()/gen_random_bytes(). Allow
-- both schemas for the token/hash functions.
CREATE SCHEMA IF NOT EXISTS extensions;

ALTER FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID, TEXT)
  SET search_path = public, extensions;
ALTER FUNCTION public.lookup_booking_secure(TEXT)
  SET search_path = public, extensions;
ALTER FUNCTION public.cancel_booking_by_token(TEXT, TEXT)
  SET search_path = public, extensions;
ALTER FUNCTION public.accept_staff_invitation(TEXT)
  SET search_path = public, extensions;
