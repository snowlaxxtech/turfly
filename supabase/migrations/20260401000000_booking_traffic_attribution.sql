-- =============================================================================
-- Booking Traffic Channel Attribution (Google Maps, Instagram, WhatsApp,
-- ChatGPT / AI Search, Google Search, QR Standee, Direct, Walk-in)
-- Forward-only migration on `public.bookings` (RLS already enabled).
-- Stores only bounded, non-PII traffic source tokens - never query paths or PII.
-- =============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS traffic_channel VARCHAR(40) NOT NULL DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS utm_source VARCHAR(80),
  ADD COLUMN IF NOT EXISTS utm_medium VARCHAR(80),
  ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(80),
  ADD COLUMN IF NOT EXISTS referrer_host VARCHAR(120);

CREATE INDEX IF NOT EXISTS idx_bookings_venue_traffic_channel
  ON public.bookings (venue_id, traffic_channel, created_at DESC);
