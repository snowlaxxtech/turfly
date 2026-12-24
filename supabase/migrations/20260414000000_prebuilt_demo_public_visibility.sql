-- Allow approved, unclaimed prebuilt demo venues (created by platform admins
-- for live turf-owner pitches) to be publicly visible on their subdomain and
-- /t/[slug] before ownership is claimed, while preserving full subscription,
-- active-owner, court-limit, and active-venue-limit gates for all regular and
-- claimed venues.

CREATE OR REPLACE FUNCTION public.venue_is_public(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.venues v
    WHERE v.id = p_venue_id
      AND v.status = 'approved'
      AND (
        (
          COALESCE(v.is_prebuilt_demo, false) = true
          AND COALESCE(v.is_claimed, false) = false
        )
        OR (
          public.owner_account_active(v.owner_user_id)
          AND public.venue_is_entitled(v.id)
          AND (SELECT count(*) FROM public.courts c WHERE c.venue_id = v.id AND c.is_active) <= public.venue_max_courts(v.id)
          AND (
            SELECT count(*)
            FROM public.venues peer
            WHERE peer.owner_user_id = v.owner_user_id
              AND peer.status = 'approved'
              AND public.owner_account_active(peer.owner_user_id)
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
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.venue_is_public(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_public(UUID) TO anon, authenticated, service_role;
