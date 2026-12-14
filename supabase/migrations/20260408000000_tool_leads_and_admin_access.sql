-- Lead capture table for Free Owner Tools (WhatsApp Slot Generator, Google Review QR,
-- Turf Pricing Calculator, Box Cricket Tournament Bracket, Squad Cost Splitter).
-- Reads are restricted to Platform Admins; writes happen via rate-limited server API.

CREATE TABLE IF NOT EXISTS public.tool_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_slug TEXT NOT NULL CHECK (char_length(tool_slug) BETWEEN 2 AND 80),
  turf_name TEXT,
  whatsapp_phone TEXT NOT NULL CHECK (whatsapp_phone ~ '^\+91[6-9][0-9]{9}$'),
  action_kind TEXT NOT NULL DEFAULT 'export',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tool_leads_created_at ON public.tool_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tool_leads_tool_slug ON public.tool_leads (tool_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tool_leads_phone ON public.tool_leads (whatsapp_phone);

ALTER TABLE public.tool_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tool_leads_admin_select ON public.tool_leads;
CREATE POLICY tool_leads_admin_select
  ON public.tool_leads
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());
