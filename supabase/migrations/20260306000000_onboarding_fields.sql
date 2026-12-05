-- Owner onboarding fields and media table.

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS venue_category TEXT,
  ADD COLUMN IF NOT EXISTS established_year INT CHECK (established_year IS NULL OR (established_year BETWEEN 1900 AND EXTRACT(YEAR FROM now())::INT)),
  ADD COLUMN IF NOT EXISTS google_business_status TEXT CHECK (google_business_status IS NULL OR google_business_status IN ('yes_verified','yes_unverified','no','not_sure')),
  ADD COLUMN IF NOT EXISTS google_business_url TEXT,
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS reschedule_hours INT NOT NULL DEFAULT 4 CHECK (reschedule_hours BETWEEN 0 AND 72),
  ADD COLUMN IF NOT EXISTS payment_policy TEXT NOT NULL DEFAULT 'pay_at_venue' CHECK (payment_policy IN ('pay_at_venue','full_online','advance_online')),
  ADD COLUMN IF NOT EXISTS advance_percent INT CHECK (advance_percent IS NULL OR advance_percent BETWEEN 1 AND 100);

ALTER TABLE public.courts
  ADD COLUMN IF NOT EXISTS indoor BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS surface TEXT,
  ADD COLUMN IF NOT EXISTS capacity INT CHECK (capacity IS NULL OR capacity > 0),
  ADD COLUMN IF NOT EXISTS photo_url TEXT;

CREATE TABLE IF NOT EXISTS public.venue_media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('cover', 'gallery', 'logo', 'court')),
  storage_path TEXT NOT NULL,
  public_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_venue_media_venue ON public.venue_media(venue_id, kind, sort_order);
ALTER TABLE public.venue_media ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.venue_media TO authenticated;
CREATE POLICY media_member_manage ON public.venue_media FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner','manager']))
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner','manager']));
