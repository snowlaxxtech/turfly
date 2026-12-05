-- Public, minimal custom-domain projection for sitemaps and LLM indexes.
-- Custom-domain rows remain private; this RPC exposes only venue_id + verified
-- hostname for venues that are already publicly bookable.

CREATE OR REPLACE FUNCTION public.public_venue_domains()
RETURNS TABLE (venue_id UUID, domain TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  -- venue_domains.domain is citext (a hostname, not an inet value), so it is
  -- already the host string. Normalise case for sitemap/LLM consumers.
  SELECT d.venue_id, lower(d.domain::TEXT)
  FROM public.venue_domains d
  WHERE d.status = 'verified'
    AND public.venue_is_public(d.venue_id)
  ORDER BY d.domain;
$$;

REVOKE ALL ON FUNCTION public.public_venue_domains() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_venue_domains() TO anon, authenticated;

COMMENT ON FUNCTION public.public_venue_domains() IS
  'Verified custom domains for public venues only. Never exposes verification tokens or private venue data.';
