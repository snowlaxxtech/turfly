-- Fix promotion trigger duration argument type.
--
-- 20260304 calls resolve_booking_promotion(..., EXTRACT(EPOCH FROM interval) / 60, ...)
-- EXTRACT returns NUMERIC, so the call resolved to a non-existent overload
-- (uuid, uuid, date, time, numeric, bigint) and every hold/booking insert failed
-- with "function ... does not exist". Cast the duration to INT at both call sites.
--
-- Forward-only: 20260304 is already applied and must not be rewritten.

CREATE OR REPLACE FUNCTION public.apply_promotion_to_hold()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promo RECORD;
  v_date DATE;
  v_time TIME;
BEGIN
  v_date := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::date;
  v_time := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::time;
  SELECT * INTO v_promo FROM public.resolve_booking_promotion(
    NEW.venue_id, NEW.court_id, v_date, v_time,
    (EXTRACT(EPOCH FROM (NEW.ends_at - NEW.starts_at)) / 60)::INT,
    COALESCE(NEW.amount_paise, 0)
  );
  IF FOUND AND v_promo.promotion_id IS NOT NULL THEN
    NEW.original_amount_paise := COALESCE(NEW.original_amount_paise, NEW.amount_paise);
    NEW.promotion_id := v_promo.promotion_id;
    NEW.promotion_label := v_promo.label;
    NEW.promotion_discount_paise := v_promo.discount_paise;
    NEW.amount_paise := GREATEST(0, NEW.amount_paise - v_promo.discount_paise);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_promotion_to_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hold RECORD;
  v_promo RECORD;
  v_date DATE;
  v_time TIME;
BEGIN
  IF NEW.hold_id IS NOT NULL THEN
    SELECT * INTO v_hold FROM public.booking_holds WHERE id = NEW.hold_id;
    IF FOUND THEN
      NEW.original_amount_paise := COALESCE(v_hold.original_amount_paise, NEW.original_amount_paise);
      NEW.promotion_id := COALESCE(v_hold.promotion_id, NEW.promotion_id);
      NEW.promotion_label := COALESCE(v_hold.promotion_label, NEW.promotion_label);
      NEW.promotion_discount_paise := COALESCE(v_hold.promotion_discount_paise, NEW.promotion_discount_paise);
    END IF;
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.promotion_id, NULL) IS NULL AND COALESCE(NEW.total_amount_paise, 0) > 0 THEN
    v_date := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::date;
    v_time := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::time;
    SELECT * INTO v_promo FROM public.resolve_booking_promotion(
      NEW.venue_id, NEW.court_id, v_date, v_time,
      (EXTRACT(EPOCH FROM (NEW.ends_at - NEW.starts_at)) / 60)::INT,
      NEW.total_amount_paise
    );
    IF FOUND AND v_promo.promotion_id IS NOT NULL THEN
      NEW.original_amount_paise := NEW.total_amount_paise;
      NEW.promotion_id := v_promo.promotion_id;
      NEW.promotion_label := v_promo.label;
      NEW.promotion_discount_paise := v_promo.discount_paise;
      NEW.amount_paise := GREATEST(0, NEW.amount_paise - v_promo.discount_paise);
      NEW.total_amount_paise := GREATEST(0, NEW.total_amount_paise - v_promo.discount_paise);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.apply_promotion_to_hold() IS
  'Applies the best active promotion to a hold; duration is cast to INT for resolve_booking_promotion.';
COMMENT ON FUNCTION public.apply_promotion_to_booking() IS
  'Applies promotion snapshots to bookings; duration is cast to INT for resolve_booking_promotion.';
