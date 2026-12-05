-- Forward-only: owner payment account requests and platform-admin approval.
-- Owners may edit their public UPI address, but only a platform admin can verify
-- or activate the account. Changing the address resets it to pending.

CREATE OR REPLACE FUNCTION public.guard_venue_payment_account_status()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.kyc_status := 'pending';
    NEW.account_status := 'pending';
    RETURN NEW;
  END IF;

  IF NEW.provider IS DISTINCT FROM OLD.provider
     OR NEW.provider_account_id IS DISTINCT FROM OLD.provider_account_id
     OR NEW.upi_vpa IS DISTINCT FROM OLD.upi_vpa
     OR NEW.upi_payee_name IS DISTINCT FROM OLD.upi_payee_name THEN
    NEW.kyc_status := 'pending';
    NEW.account_status := 'pending';
  ELSE
    NEW.kyc_status := OLD.kyc_status;
    NEW.account_status := OLD.account_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS venue_payment_account_status_guard ON public.venue_payment_accounts;
CREATE TRIGGER venue_payment_account_status_guard
  BEFORE INSERT OR UPDATE ON public.venue_payment_accounts
  FOR EACH ROW EXECUTE FUNCTION public.guard_venue_payment_account_status();

CREATE OR REPLACE FUNCTION public.admin_set_venue_payment_account_status(
  p_account_id UUID,
  p_kyc_status TEXT,
  p_account_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_account RECORD;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF p_kyc_status NOT IN ('pending', 'verified', 'rejected') THEN
    RAISE EXCEPTION 'invalid_kyc_status';
  END IF;
  IF p_account_status NOT IN ('pending', 'active', 'suspended', 'rejected') THEN
    RAISE EXCEPTION 'invalid_account_status';
  END IF;

  UPDATE public.venue_payment_accounts
  SET kyc_status = p_kyc_status,
      account_status = p_account_status,
      updated_at = now()
  WHERE id = p_account_id
  RETURNING * INTO v_account;

  IF NOT FOUND THEN RAISE EXCEPTION 'account_not_found'; END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_admin,
    'venue_payment_account_status_changed',
    'venue_payment_accounts',
    v_account.id::text,
    v_account.venue_id,
    jsonb_build_object(
      'provider', v_account.provider,
      'kyc_status', p_kyc_status,
      'account_status', p_account_status
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'account_id', v_account.id,
    'provider', v_account.provider,
    'kyc_status', v_account.kyc_status,
    'account_status', v_account.account_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_venue_payment_account_status(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_venue_payment_account_status(UUID, TEXT, TEXT) TO authenticated;
