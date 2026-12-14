-- Fix public.lookup_booking_secure(text):
-- Previously declared `v_booking RECORD` while returning `JSONB`, which raised
-- `invalid input syntax for type json` whenever a valid lookup token matched a booking.
-- That broke token-authorized mobile checkout recovery (`/checkout/[bookingId]?token=...`),
-- guest status polling (`/api/bookings/status`), guest lookup, and token-scoped payment init.
-- Declare `v_booking JSONB`, strip `lookup_token_hash` from the response, and keep
-- `extensions` in `search_path` so `digest(...)` always resolves.

CREATE OR REPLACE FUNCTION public.lookup_booking_secure(p_lookup_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $function$
DECLARE
  v_booking JSONB;
  v_token_hash TEXT;
BEGIN
  IF p_lookup_token IS NULL OR length(trim(p_lookup_token)) < 16 THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  v_token_hash := encode(digest(p_lookup_token, 'sha256'), 'hex');

  SELECT (to_jsonb(b) - 'lookup_token_hash') || jsonb_build_object(
    'venue_name', v.name,
    'venue_address', v.address,
    'venue_city', v.city,
    'venue_locality', v.locality,
    'google_maps_url', v.google_maps_url,
    'public_phone', v.public_phone
  )
  INTO v_booking
  FROM public.bookings b
  JOIN public.venues v ON v.id = b.venue_id
  WHERE b.lookup_token_hash = v_token_hash
  LIMIT 1;

  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  RETURN v_booking;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.lookup_booking_secure(text) TO anon, authenticated, service_role;
