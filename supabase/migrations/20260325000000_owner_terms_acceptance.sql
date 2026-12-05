-- Owner terms acceptance.
-- Forward-only. Records the exact terms version a turf owner accepted, with a
-- timestamp and an audit row. Acceptance itself is a client action, but the
-- write and the version check are authoritative in Postgres.

ALTER TABLE public.owner_accounts
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS terms_version TEXT,
  ADD COLUMN IF NOT EXISTS terms_accepted_source TEXT;

CREATE OR REPLACE FUNCTION public.record_owner_terms_acceptance(
  p_version TEXT,
  p_source TEXT DEFAULT 'signup'
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_version TEXT := NULLIF(trim(COALESCE(p_version, '')), '');
  v_source TEXT := NULLIF(left(trim(COALESCE(p_source, 'signup')), 40), '');
  v_row public.owner_accounts%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF v_version IS NULL OR v_version !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'invalid_terms_version';
  END IF;

  INSERT INTO public.owner_accounts (
    user_id, terms_accepted_at, terms_version, terms_accepted_source, updated_at
  )
  VALUES (v_user, now(), v_version, COALESCE(v_source, 'signup'), now())
  ON CONFLICT (user_id) DO UPDATE
  SET terms_accepted_at = CASE
        WHEN public.owner_accounts.terms_version = EXCLUDED.terms_version
             AND public.owner_accounts.terms_accepted_at IS NOT NULL
          THEN public.owner_accounts.terms_accepted_at
        ELSE now()
      END,
      terms_version = EXCLUDED.terms_version,
      terms_accepted_source = EXCLUDED.terms_accepted_source,
      updated_at = now()
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (
    v_user,
    'owner_terms.accepted',
    'owner_accounts',
    v_user::TEXT,
    jsonb_build_object('terms_version', v_version, 'source', COALESCE(v_source, 'signup'))
  );

  RETURN jsonb_build_object(
    'ok', true,
    'terms_version', v_row.terms_version,
    'accepted_at', v_row.terms_accepted_at,
    'source', v_row.terms_accepted_source
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_owner_terms_acceptance(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_owner_terms_acceptance(TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.owner_terms_status()
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'accepted_at', a.terms_accepted_at,
        'version', a.terms_version,
        'source', a.terms_accepted_source
      )
      FROM public.owner_accounts a
      WHERE a.user_id = auth.uid()
    ),
    jsonb_build_object('accepted_at', NULL, 'version', NULL, 'source', NULL)
  );
$$;

REVOKE ALL ON FUNCTION public.owner_terms_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_terms_status() TO authenticated, service_role;

COMMENT ON COLUMN public.owner_accounts.terms_version IS
  'The exact owner-terms version the owner accepted. A newer published version requires a new acceptance.';
COMMENT ON FUNCTION public.record_owner_terms_acceptance(TEXT, TEXT) IS
  'Idempotently records the authenticated owner acceptance of a dated terms version, with an audit row.';
COMMENT ON FUNCTION public.owner_terms_status() IS
  'Returns the authenticated owner terms acceptance state. Never exposes another owner row.';
