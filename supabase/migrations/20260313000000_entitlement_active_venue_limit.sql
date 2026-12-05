-- Enforce the plan's active-venue limit on public visibility.
-- A venue is public only when it is approved, entitled, within its court limit
-- and among the oldest venues covered by the owner's plan. This counts public
-- candidates directly (rather than calling venue_is_public recursively).

CREATE OR REPLACE FUNCTION public.venue_is_public(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.venues v
    WHERE v.id = p_venue_id
      AND v.status = 'approved'
      AND public.venue_is_entitled(v.id)
      AND (SELECT count(*) FROM public.courts c WHERE c.venue_id = v.id AND c.is_active) <= public.venue_max_courts(v.id)
      AND (
        SELECT count(*)
        FROM public.venues peer
        WHERE peer.owner_user_id = v.owner_user_id
          AND peer.status = 'approved'
          AND public.venue_is_entitled(peer.id)
          AND (SELECT count(*) FROM public.courts pc WHERE pc.venue_id = peer.id AND pc.is_active) <= public.venue_max_courts(peer.id)
          AND peer.created_at <= v.created_at
      ) <= COALESCE(
        (SELECT sp.max_active_venues
         FROM public.subscriptions s
         JOIN public.subscription_plans sp ON sp.code = s.plan
         WHERE s.venue_id = v.id
         ORDER BY s.created_at DESC
         LIMIT 1),
        1
      )
  );
$$;

REVOKE ALL ON FUNCTION public.venue_is_public(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_public(UUID) TO anon, authenticated;

COMMENT ON FUNCTION public.venue_is_public(UUID) IS
  'Approved + entitled + within court and max_active_venues plan limits; deterministic oldest-venue ranking.';
