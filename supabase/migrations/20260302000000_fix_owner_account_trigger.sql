-- Fix: venues without an owner (legacy/import rows) must not break the owner_accounts trigger.
CREATE OR REPLACE FUNCTION public.ensure_owner_account_for_venue()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.owner_user_id IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.owner_accounts (user_id, business_name, phone, billing_email)
  SELECT NEW.owner_user_id, v.name, v.public_phone, v.public_email
  FROM public.venues v WHERE v.id = NEW.id
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
