-- Forward-only migration: Zero-bloat Cloudflare R2 media URLs, 360 panorama, and Google Maps embeds.
-- Binary images are never stored in PostgreSQL; only validated CDN/embed URL strings are stored.

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS panorama_360_url TEXT,
  ADD COLUMN IF NOT EXISTS google_maps_embed_url TEXT,
  ADD COLUMN IF NOT EXISTS google_maps_directions_url TEXT;

COMMENT ON COLUMN public.venues.gallery_urls IS
  'Ordered list of compressed WebP CDN image URLs (Cloudflare R2 or approved storage) for the venue hero and gallery.';
COMMENT ON COLUMN public.venues.panorama_360_url IS
  'URL to an equirectangular 360-degree turf WebP panorama (R2 CDN) or Google Street View embed URL.';
COMMENT ON COLUMN public.venues.google_maps_embed_url IS
  'Validated Google Maps Embed HTTPS URL (place/view/streetview mode) rendered inside the venue map tab.';
COMMENT ON COLUMN public.venues.google_maps_directions_url IS
  'Direct Google Maps navigation URL opened by Navigate to Turf and WhatsApp match invite buttons.';

-- Idempotent backfill from legacy columns so existing venues carry forward seamlessly.
UPDATE public.venues
SET gallery_urls = COALESCE(gallery_images, '{}')
WHERE cardinality(gallery_urls) = 0
  AND gallery_images IS NOT NULL
  AND cardinality(gallery_images) > 0;

UPDATE public.venues
SET google_maps_directions_url = COALESCE(NULLIF(directions_url, ''), NULLIF(google_maps_url, ''))
WHERE google_maps_directions_url IS NULL
  AND (NULLIF(directions_url, '') IS NOT NULL OR NULLIF(google_maps_url, '') IS NOT NULL);

-- Forward-only view replacement: preserve all existing column positions and append the 4 new public-safe columns.
CREATE OR REPLACE VIEW public.public_venues
WITH (security_invoker = true) AS
SELECT
  v.id, v.slug, v.name, v.status, v.tagline, v.about, v.locality, v.city, v.state,
  v.address, v.google_maps_url, v.lat, v.lng, v.rating, v.review_count,
  v.starting_price_paise, v.cover_image, v.gallery_images, v.amenities,
  v.public_phone, v.public_email, v.sports, v.whatsapp_greeting,
  v.cancellation_hours, v.refund_percentage, v.rain_policy, v.timezone,
  v.verified, v.featured, v.theme_color, v.logo_url, v.social_links,
  v.seo_title, v.seo_description, v.published_at, v.created_at,
  v.pincode, v.landmark, v.payment_policy, v.advance_percent, v.reschedule_hours,
  v.logo_light_url, v.logo_dark_url, v.favicon_url, v.promotional_banner, v.site_pages,
  v.google_place_id, v.directions_url, v.parking_instructions,
  v.gallery_urls, v.panorama_360_url, v.google_maps_embed_url, v.google_maps_directions_url
FROM public.venues v
WHERE public.venue_is_public(v.id);

GRANT SELECT ON public.public_venues TO anon, authenticated;

REVOKE SELECT ON TABLE public.venues FROM anon;
GRANT SELECT (
  id, slug, name, status, tagline, about, locality, city, state, address,
  pincode, landmark, google_maps_url, directions_url, parking_instructions,
  google_place_id, lat, lng, rating, review_count, starting_price_paise,
  cover_image, gallery_images, gallery_urls, panorama_360_url,
  google_maps_embed_url, google_maps_directions_url,
  public_phone, public_email, amenities,
  whatsapp_greeting, sports, cancellation_hours, refund_percentage, rain_policy,
  timezone, verified, featured, theme_color, logo_url, logo_light_url,
  logo_dark_url, favicon_url, social_links, seo_title, seo_description,
  promotional_banner, site_pages, payment_policy, advance_percent,
  reschedule_hours, published_at, created_at
) ON TABLE public.venues TO anon;

-- Enrich public_booking_pass so /pass/[bookingId] and its dynamic OG ticket card receive
-- google_maps_directions_url and venue cover_image while preserving opaque-token-only privacy.
CREATE OR REPLACE FUNCTION public.public_booking_pass(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hash TEXT;
  v_b RECORD;
  v_venue RECORD;
  v_court TEXT;
  v_collected BIGINT;
  v_maps TEXT;
BEGIN
  IF p_lookup_token IS NULL OR length(trim(p_lookup_token)) < 20 THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;
  v_hash := encode(digest(p_lookup_token, 'sha256'), 'hex');

  SELECT * INTO v_b FROM public.bookings WHERE lookup_token_hash = v_hash LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  SELECT name INTO v_court FROM public.courts WHERE id = v_b.court_id;

  v_collected := public._booking_collected_paise(v_b.id);
  v_maps := COALESCE(
    NULLIF(v_venue.google_maps_directions_url, ''),
    NULLIF(v_venue.directions_url, ''),
    NULLIF(v_venue.google_maps_url, ''),
    CASE
      WHEN v_venue.lat IS NOT NULL AND v_venue.lng IS NOT NULL
        THEN 'https://www.google.com/maps/dir/?api=1&destination=' || v_venue.lat || ',' || v_venue.lng
      ELSE NULL
    END
  );

  RETURN jsonb_build_object(
    'code', v_b.public_code,
    'status', v_b.status,
    'payment_status', v_b.payment_status,
    'payment_method', v_b.payment_method,
    'starts_at', v_b.starts_at,
    'ends_at', v_b.ends_at,
    'court_name', v_court,
    'sport', v_b.sport_slug,
    'customer_name', v_b.customer_name,
    'total_paise', v_b.total_amount_paise,
    'discount_paise', v_b.discount_paise + v_b.promotion_discount_paise,
    'tax_paise', v_b.tax_paise,
    'collected_paise', v_collected,
    'balance_paise', GREATEST(v_b.total_amount_paise - v_collected, 0),
    'venue', jsonb_build_object(
      'id', v_venue.id,
      'name', v_venue.name,
      'slug', v_venue.slug,
      'address', v_venue.address,
      'locality', v_venue.locality,
      'city', v_venue.city,
      'state', v_venue.state,
      'pincode', v_venue.pincode,
      'landmark', v_venue.landmark,
      'phone', v_venue.public_phone,
      'logo_url', COALESCE(v_venue.logo_light_url, v_venue.logo_url),
      'cover_image', v_venue.cover_image,
      'favicon_url', v_venue.favicon_url,
      'theme_color', v_venue.theme_color,
      'maps_url', v_maps,
      'google_maps_embed_url', v_venue.google_maps_embed_url,
      'lat', v_venue.lat,
      'lng', v_venue.lng,
      'timezone', COALESCE(v_venue.timezone, 'Asia/Kolkata'),
      'cancellation_hours', v_venue.cancellation_hours,
      'refund_percentage', v_venue.refund_percentage,
      'rain_policy', v_venue.rain_policy,
      'reschedule_hours', v_venue.reschedule_hours
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.public_booking_pass(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_booking_pass(TEXT) TO anon, authenticated, service_role;
