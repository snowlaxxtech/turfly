-- Turfly owner in-app notifications
-- Forward-only; requires 20260304 (owner experience) and 20260301 (operations).
--
-- Design rules:
--   * Notifications are created inside the booking write transaction by a
--     SECURITY DEFINER trigger. Clients can never choose recipients, ids,
--     amounts or event types.
--   * Recipient fan-out is resolved from venue_members + venue owner, then
--     filtered by each user's in-app preference (default true).
--   * No customer phone/email/request text is copied into title, body or
--     metadata. Only the first name, booking reference, court and safe amounts.
--   * Internal fan-out functions are executable by nobody; the trigger runs as
--     the function owner. Only mark_all_notifications_read() is client-callable.

-- ---------------------------------------------------------------------------
-- 1. In-app notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL
    CHECK (event_type ~ '^[a-z][a-z0-9_]*([.][a-z][a-z0-9_]*)+$'),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notifications_dedupe_key_key UNIQUE (dedupe_key)
);

-- Inbox / unread badge read path (recipient_user_id = auth.uid()).
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications(recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications(recipient_user_id, created_at DESC)
  WHERE read_at IS NULL;

-- Venue timeline / owner analytics read path.
CREATE INDEX IF NOT EXISTS idx_notifications_venue_created
  ON public.notifications(venue_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Self-only preferences
-- ---------------------------------------------------------------------------
-- A NULL venue_id means "all venues" for that event type. PostgreSQL primary
-- keys cannot contain NULL, so venue_scope is a generated, non-null projection
-- of venue_id (zero UUID = the all-venues default). The effective key is
-- (user_id, COALESCE(venue_id, zero-uuid), event_type).
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID REFERENCES public.venues(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL
    CHECK (event_type ~ '^[a-z][a-z0-9_]*([.][a-z][a-z0-9_]*)+$'),
  in_app BOOLEAN NOT NULL DEFAULT true,
  email BOOLEAN NOT NULL DEFAULT false,
  digest_mode TEXT NOT NULL DEFAULT 'instant'
    CHECK (digest_mode IN ('instant', 'daily', 'weekly')),
  quiet_hours JSONB,
  venue_scope UUID NOT NULL GENERATED ALWAYS AS (
    COALESCE(venue_id, '00000000-0000-0000-0000-000000000000'::UUID)
  ) STORED,
  CONSTRAINT notification_preferences_pkey
    PRIMARY KEY (user_id, venue_scope, event_type),
  CONSTRAINT notification_preferences_quiet_hours_check
    CHECK (quiet_hours IS NULL OR jsonb_typeof(quiet_hours) = 'object')
);

-- ---------------------------------------------------------------------------
-- 3. Delivery attempts (worker/service-role only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'sent', 'failed', 'skipped')),
  attempts INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INT NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  provider_message_id TEXT,
  safe_error TEXT,
  next_attempt_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notification_deliveries_notification_channel_key
    UNIQUE (notification_id, channel),
  -- The inline attempts>=0 check is auto-named ..._attempts_check, so this
  -- explicit bound uses a distinct name.
  CONSTRAINT notification_deliveries_attempts_max_check
    CHECK (attempts <= max_attempts)
);

-- ---------------------------------------------------------------------------
-- 4. Recipient resolution (internal; no client EXECUTE)
-- ---------------------------------------------------------------------------
-- Returns current venue members and the venue owner whose effective in-app
-- preference for this event type is true. Precedence: venue-specific row,
-- then the all-venues (venue_id IS NULL) row, then the default true.
CREATE OR REPLACE FUNCTION public.notification_recipients(
  p_venue_id UUID,
  p_event_type TEXT
)
RETURNS TABLE (recipient_user_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH current_recipients AS (
    SELECT m.user_id
    FROM public.venue_members m
    WHERE m.venue_id = p_venue_id
    UNION
    SELECT v.owner_user_id
    FROM public.venues v
    WHERE v.id = p_venue_id AND v.owner_user_id IS NOT NULL
  ),
  resolved AS (
    SELECT r.user_id,
           COALESCE(
             (SELECT pref.in_app
              FROM public.notification_preferences pref
              WHERE pref.user_id = r.user_id
                AND pref.venue_id = p_venue_id
                AND pref.event_type = p_event_type
              LIMIT 1),
             (SELECT pref.in_app
              FROM public.notification_preferences pref
              WHERE pref.user_id = r.user_id
                AND pref.venue_id IS NULL
                AND pref.event_type = p_event_type
              LIMIT 1),
             TRUE
           ) AS in_app
    FROM current_recipients r
  )
  SELECT r.user_id AS recipient_user_id
  FROM resolved r
  WHERE r.in_app;
$$;

-- Internal fan-out helper. The per-recipient suffix makes dedupe_key unique
-- per row while remaining idempotent for concurrent booking updates.
CREATE OR REPLACE FUNCTION public.enqueue_venue_notification(
  p_venue_id UUID,
  p_event_type TEXT,
  p_title TEXT,
  p_body TEXT,
  p_href TEXT,
  p_metadata JSONB,
  p_dedupe_key TEXT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted INT;
BEGIN
  IF p_venue_id IS NULL OR p_event_type IS NULL THEN
    RAISE EXCEPTION 'notification_scope_required';
  END IF;
  IF p_dedupe_key IS NULL OR btrim(p_dedupe_key) = '' THEN
    RAISE EXCEPTION 'notification_dedupe_key_required';
  END IF;

  INSERT INTO public.notifications (
    venue_id, recipient_user_id, event_type, title, body, href, metadata, dedupe_key
  )
  SELECT p_venue_id,
         r.recipient_user_id,
         p_event_type,
         p_title,
         p_body,
         p_href,
         COALESCE(p_metadata, '{}'::jsonb),
         p_dedupe_key || ':' || r.recipient_user_id::TEXT
  FROM public.notification_recipients(p_venue_id, p_event_type) AS r
  ON CONFLICT (dedupe_key) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Booking trigger (same transaction only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_booking_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_first_name TEXT;
  v_court_name TEXT;
  v_timezone TEXT;
  v_when TEXT;
  v_old_when TEXT;
  v_amount TEXT;
  v_href TEXT;
  v_metadata JSONB;
  v_cancel_title TEXT;
  v_payment_failed_key TEXT;
BEGIN
  -- First token only; never copy a phone-like name into the notification.
  v_first_name := split_part(btrim(COALESCE(NEW.customer_name, '')), ' ', 1);
  IF v_first_name = ''
     OR (v_first_name ~ '^[+]?[0-9() -]{5,}$' AND v_first_name ~ '[0-9]') THEN
    v_first_name := 'Guest';
  END IF;
  v_first_name := left(v_first_name, 40);

  SELECT left(c.name, 80) INTO v_court_name
  FROM public.courts c
  WHERE c.id = NEW.court_id;
  v_court_name := COALESCE(NULLIF(btrim(v_court_name), ''), 'Court');

  SELECT COALESCE(NULLIF(v.timezone, ''), 'Asia/Kolkata') INTO v_timezone
  FROM public.venues v
  WHERE v.id = NEW.venue_id;
  v_timezone := COALESCE(NULLIF(v_timezone, ''), 'Asia/Kolkata');

  v_when := to_char(NEW.starts_at AT TIME ZONE v_timezone, 'DD Mon, HH24:MI')
            || ' - ' ||
            to_char(NEW.ends_at AT TIME ZONE v_timezone, 'DD Mon, HH24:MI');
  v_amount := 'INR ' || to_char((COALESCE(NEW.total_amount_paise, 0) / 100.0), 'FM999999999999990.00');
  v_href := '/owner/venues/' || NEW.venue_id::TEXT || '/bookings?q=' || NEW.public_code;

  -- Safe, non-PII metadata. No phone, email or free-text special requests.
  v_metadata := jsonb_build_object(
    'booking_id', NEW.id,
    'venue_id', NEW.venue_id,
    'court_id', NEW.court_id,
    'court_name', v_court_name,
    'sport_slug', NEW.sport_slug,
    'public_code', NEW.public_code,
    'booking_source', left(COALESCE(NEW.booking_source, ''), 64),
    'payment_method', NEW.payment_method,
    'status', NEW.status,
    'payment_status', NEW.payment_status,
    'starts_at', NEW.starts_at,
    'ends_at', NEW.ends_at,
    'timezone', v_timezone,
    'customer_first_name', v_first_name,
    'amounts', jsonb_build_object(
      'amount_paise', NEW.amount_paise,
      'total_amount_paise', NEW.total_amount_paise,
      'tax_paise', NEW.tax_paise,
      'convenience_fee_paise', NEW.convenience_fee_paise,
      'discount_paise', NEW.discount_paise,
      'promotion_discount_paise', NEW.promotion_discount_paise,
      'balance_paise', CASE
        WHEN NEW.status IN ('cancelled_by_customer', 'cancelled_by_venue', 'expired') THEN 0
        WHEN NEW.payment_status IN ('paid', 'refunded') THEN 0
        ELSE NEW.total_amount_paise
      END
    )
  );

  v_cancel_title := CASE NEW.status
    WHEN 'cancelled_by_customer' THEN 'Booking cancelled by customer'
    ELSE 'Booking cancelled by venue'
  END;

  v_payment_failed_key := 'booking:' || NEW.id::TEXT || ':payment_failed:' ||
    COALESCE(
      NULLIF(NEW.payment_transaction_id, ''),
      md5(COALESCE(NEW.payment_status::TEXT, '') || '|'
          || COALESCE(extract(epoch FROM NEW.updated_at)::TEXT,
                      extract(epoch FROM NEW.created_at)::TEXT,
                      ''))
    );

  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_venue_notification(
      NEW.venue_id,
      'booking.created',
      'New booking',
      v_first_name || ' booked ' || v_court_name || ' - ' || NEW.public_code
        || ' - ' || v_when || ' - ' || v_amount || '.',
      v_href,
      v_metadata,
      'booking:' || NEW.id::TEXT || ':created'
    );

    IF NEW.status = 'checked_in' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.checked_in',
        'Guest checked in',
        v_first_name || ' checked in - ' || NEW.public_code || ' - '
          || v_court_name || ' - ' || v_when || '.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':checked_in'
      );
    END IF;

    IF NEW.status IN ('cancelled_by_customer', 'cancelled_by_venue') THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.cancelled',
        v_cancel_title,
        v_first_name || ' - ' || NEW.public_code || ' - ' || v_court_name
          || ' - ' || v_when || ' was cancelled.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':cancelled'
      );
    END IF;

    IF NEW.payment_status = 'paid' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.payment_received',
        'Payment received',
        v_amount || ' received from ' || v_first_name || ' - '
          || NEW.public_code || ' - ' || v_court_name || ' - ' || v_when || '.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':payment_received'
      );
    END IF;

    IF NEW.payment_status = 'failed' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.payment_failed',
        'Payment failed',
        'Payment failed for ' || v_first_name || ' - ' || NEW.public_code
          || ' - ' || v_court_name || ' - ' || v_when || ' - ' || v_amount || '.',
        v_href,
        v_metadata,
        v_payment_failed_key
      );
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE path.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status IN ('cancelled_by_customer', 'cancelled_by_venue') THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.cancelled',
        v_cancel_title,
        v_first_name || ' - ' || NEW.public_code || ' - ' || v_court_name
          || ' - ' || v_when || ' was cancelled.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':cancelled'
      );
    END IF;

    IF NEW.status = 'checked_in' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.checked_in',
        'Guest checked in',
        v_first_name || ' checked in - ' || NEW.public_code || ' - '
          || v_court_name || ' - ' || v_when || '.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':checked_in'
      );
    END IF;
  END IF;

  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
    IF NEW.payment_status = 'paid' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.payment_received',
        'Payment received',
        v_amount || ' received from ' || v_first_name || ' - '
          || NEW.public_code || ' - ' || v_court_name || ' - ' || v_when || '.',
        v_href,
        v_metadata,
        'booking:' || NEW.id::TEXT || ':payment_received'
      );
    END IF;

    IF NEW.payment_status = 'failed' THEN
      PERFORM public.enqueue_venue_notification(
        NEW.venue_id,
        'booking.payment_failed',
        'Payment failed',
        'Payment failed for ' || v_first_name || ' - ' || NEW.public_code
          || ' - ' || v_court_name || ' - ' || v_when || ' - ' || v_amount || '.',
        v_href,
        v_metadata,
        v_payment_failed_key
      );
    END IF;
  END IF;

  IF NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.court_id IS DISTINCT FROM OLD.court_id THEN
    v_old_when := to_char(OLD.starts_at AT TIME ZONE v_timezone, 'DD Mon, HH24:MI')
                  || ' - ' ||
                  to_char(OLD.ends_at AT TIME ZONE v_timezone, 'DD Mon, HH24:MI');

    PERFORM public.enqueue_venue_notification(
      NEW.venue_id,
      'booking.rescheduled',
      'Booking rescheduled',
      v_first_name || ' - ' || NEW.public_code || ' moved to ' || v_court_name
        || ' - ' || v_when || ' (was ' || v_old_when || ').',
      v_href,
      v_metadata || jsonb_build_object(
        'previous_starts_at', OLD.starts_at,
        'previous_ends_at', OLD.ends_at,
        'previous_court_id', OLD.court_id,
        'previous_court_name', COALESCE(
          NULLIF(btrim(
            (SELECT left(c.name, 80) FROM public.courts c WHERE c.id = OLD.court_id)
          ), ''),
          'Court'
        )
      ),
      'booking:' || NEW.id::TEXT || ':rescheduled:' || md5(
        COALESCE(extract(epoch FROM OLD.starts_at)::TEXT, '') || '|' ||
        COALESCE(extract(epoch FROM OLD.ends_at)::TEXT, '') || '|' ||
        COALESCE(OLD.court_id::TEXT, '') || '|' ||
        COALESCE(extract(epoch FROM NEW.starts_at)::TEXT, '') || '|' ||
        COALESCE(extract(epoch FROM NEW.ends_at)::TEXT, '') || '|' ||
        COALESCE(NEW.court_id::TEXT, '')
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_create_notifications ON public.bookings;
CREATE TRIGGER bookings_create_notifications
AFTER INSERT OR UPDATE OF status, payment_status, starts_at, ends_at, court_id
ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.create_booking_notifications();

-- ---------------------------------------------------------------------------
-- 6. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

-- Recipients only see their own rows while they still belong to the venue.
-- has_venue_role() covers every current venue role plus venue ownership.
DROP POLICY IF EXISTS notifications_recipient_read ON public.notifications;
CREATE POLICY notifications_recipient_read ON public.notifications
  FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    AND public.has_venue_role(
      venue_id,
      ARRAY['owner', 'manager', 'staff', 'bookings_only']
    )
  );

-- read_at is the only writable column (enforced by the column grant below).
DROP POLICY IF EXISTS notifications_recipient_mark_read ON public.notifications;
CREATE POLICY notifications_recipient_mark_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    recipient_user_id = auth.uid()
    AND public.has_venue_role(
      venue_id,
      ARRAY['owner', 'manager', 'staff', 'bookings_only']
    )
  )
  WITH CHECK (
    recipient_user_id = auth.uid()
    AND public.has_venue_role(
      venue_id,
      ARRAY['owner', 'manager', 'staff', 'bookings_only']
    )
  );

DROP POLICY IF EXISTS notification_preferences_self ON public.notification_preferences;
CREATE POLICY notification_preferences_self ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- notification_deliveries: intentionally no policies. Only service_role
-- (which bypasses RLS) can read or write delivery attempts.

-- ---------------------------------------------------------------------------
-- 7. Explicit grants / revokes
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;
GRANT ALL ON TABLE public.notifications TO service_role;

REVOKE ALL ON TABLE public.notification_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences TO authenticated;
GRANT ALL ON TABLE public.notification_preferences TO service_role;

REVOKE ALL ON TABLE public.notification_deliveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.notification_deliveries TO service_role;

-- Internal fan-out functions are never client-callable.
REVOKE ALL ON FUNCTION public.notification_recipients(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_venue_notification(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_booking_notifications()
  FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. mark_all_notifications_read() - scoped to auth.uid(), no arguments
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_marked INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  UPDATE public.notifications
  SET read_at = now()
  WHERE recipient_user_id = auth.uid()
    AND read_at IS NULL
    AND public.has_venue_membership(venue_id, auth.uid());

  GET DIAGNOSTICS v_marked = ROW_COUNT;
  RETURN jsonb_build_object('marked_read', v_marked);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

-- ---------------------------------------------------------------------------
-- 9. Supabase Realtime (guarded: no duplicate publication membership)
-- ---------------------------------------------------------------------------
-- Realtime checks the SELECT policy above for each subscriber. FULL identity
-- lets UPDATE authorization evaluate both the old and new row state.
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_publication
    WHERE pubname = 'supabase_realtime'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication
      WHERE pubname = 'supabase_realtime' AND puballtables
    ) AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 10. Documentation
-- ---------------------------------------------------------------------------
COMMENT ON TABLE public.notifications IS
  'Owner in-app notifications. Rows are inserted only by the bookings_create_notifications trigger; clients can only read their own rows and set read_at.';
COMMENT ON COLUMN public.notifications.event_type IS
  'booking.created | booking.cancelled | booking.rescheduled | booking.checked_in | booking.payment_received | booking.payment_failed.';
COMMENT ON COLUMN public.notifications.recipient_user_id IS
  'Current venue member or owner. SELECT is denied after membership is removed.';
COMMENT ON COLUMN public.notifications.dedupe_key IS
  'Per-recipient idempotency key (event key + recipient uuid). UNIQUE and used by ON CONFLICT DO NOTHING.';
COMMENT ON COLUMN public.notifications.metadata IS
  'Safe operational metadata: ids, court, times, statuses and amounts only. Never customer phone, email or free-text requests.';

COMMENT ON TABLE public.notification_preferences IS
  'Self-only notification preferences. venue_id NULL is the all-venues default; a venue-specific row overrides it.';
COMMENT ON COLUMN public.notification_preferences.venue_scope IS
  'Non-null projection of venue_id for the primary key: zero UUID represents the all-venues default.';
COMMENT ON COLUMN public.notification_preferences.quiet_hours IS
  'Optional JSON object, e.g. {"start":"22:00","end":"08:00"}; applies to non-in-app delivery.';

COMMENT ON TABLE public.notification_deliveries IS
  'Channel delivery attempts. No client policies or grants: service_role/worker only.';
COMMENT ON COLUMN public.notification_deliveries.safe_error IS
  'Sanitized error text safe for operator display; never provider secrets or raw payloads.';

COMMENT ON FUNCTION public.notification_recipients(UUID, TEXT) IS
  'Internal fan-out: current venue members and owner with effective in-app preference enabled (default true).';
COMMENT ON FUNCTION public.enqueue_venue_notification(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT) IS
  'Internal idempotent fan-out helper. Dedupe key is suffixed with the recipient uuid.';
COMMENT ON FUNCTION public.create_booking_notifications() IS
  'Booking trigger: emits owner notifications for created/cancelled/rescheduled/checked-in/payment events in the same transaction.';
COMMENT ON FUNCTION public.mark_all_notifications_read() IS
  'Marks all unread notifications for auth.uid() as read. No arguments; cannot target another user.';
