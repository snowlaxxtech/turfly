-- Single-Number Meta WhatsApp Cloud API logs, cost tracking, Growth Add-on flags,
-- booking notification idempotency timestamps, and Owner EOD idempotency locks.

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS whatsapp_growth_addon BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_monthly_marketing_quota INTEGER NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS eod_report_time TIME NOT NULL DEFAULT '23:45:00',
  ADD COLUMN IF NOT EXISTS eod_last_sent_date DATE,
  ADD COLUMN IF NOT EXISTS google_review_url TEXT;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS confirmation_wa_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_ping_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  recipient_phone TEXT NOT NULL,
  template_name TEXT NOT NULL,
  template_category TEXT NOT NULL CHECK (template_category IN ('authentication', 'utility', 'marketing', 'service_reply')),
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  error_message TEXT,
  estimated_cost_paise INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_venue_created ON public.whatsapp_logs (venue_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_provider_msg ON public.whatsapp_logs (provider_message_id) WHERE provider_message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_venue_cat_month ON public.whatsapp_logs (venue_id, template_category, created_at DESC);

ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS whatsapp_logs_admin_select ON public.whatsapp_logs;
CREATE POLICY whatsapp_logs_admin_select
  ON public.whatsapp_logs
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());
