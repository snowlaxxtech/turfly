-- Turfly durable background jobs on Supabase pgmq (20260316).
-- Forward-only. This migration is additive and must never break the chain when
-- the pgmq extension is unavailable on the current plan.
--
-- Design rules:
--   * pgmq is the delivery mechanism. A guarded DO block attempts to enable the
--     extension and creates the five Turfly queues. When pgmq cannot be
--     enabled, job_backend_state records a machine-readable reason and every
--     public job function fails closed with that reason. No function pretends a
--     queue exists.
--   * background_jobs is the authoritative ledger: idempotency key, attempts,
--     maximum attempts, status, safe error code and tenant/venue tag.
--   * job_audit_log is append-only and deliberately stores no payload or PII.
--   * dead_letter_jobs snapshots the safe payload for manual replay. The payload
--     contract forbids obvious PII keys and caps size.
--   * Everything is service-role only. RLS is enabled and all table/function
--     grants are revoked from PUBLIC, anon and authenticated.
--   * Consumers re-read job metadata from background_jobs, never from the queue
--     message, so a tampered message cannot change the job type or payload.

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.job_payload_is_safe(p_payload JSONB)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
  SELECT p_payload IS NOT NULL
     AND jsonb_typeof(p_payload) = 'object'
     AND pg_column_size(p_payload) <= 32768
     AND NOT EXISTS (
       SELECT 1
       FROM jsonb_object_keys(p_payload) AS key
       WHERE key ~* '(^|_)(email|e_mail|phone|mobile|whatsapp|full_name|first_name|last_name|name|address|street|city|state|postal|zip|otp|token|password|secret|aadhaar|pan|dob|card|upi|ifsc|account_number|ssn|ip|user_agent|latitude|longitude|geo|location|notes|message|body|contact)($|_)'
     );
$fn$;

COMMENT ON FUNCTION public.job_payload_is_safe(JSONB) IS
  'True only for a JSON object <= 32KB without obvious PII keys at the top level. TypeScript producers also scan nested keys and values.';

CREATE OR REPLACE FUNCTION public.job_pgmq_available()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $fn$
  SELECT to_regnamespace('pgmq') IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'pgmq' AND p.proname = 'send' AND p.pronargs >= 2
     )
     AND EXISTS (
       SELECT 1
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'pgmq' AND p.proname = 'read' AND p.pronargs >= 3
     )
     AND EXISTS (
       SELECT 1
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'pgmq' AND p.proname = 'archive' AND p.pronargs >= 2
     );
$fn$;

COMMENT ON FUNCTION public.job_pgmq_available() IS
  'Live capability check. False when the pgmq schema or the send/read/archive functions are missing, which is the documented fallback signal.';

CREATE OR REPLACE FUNCTION public.job_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Backend state and queue registry
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_backend_state (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE,
  backend TEXT NOT NULL DEFAULT 'unavailable'
    CHECK (backend IN ('pgmq', 'unavailable')),
  reason TEXT,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT job_backend_state_singleton_check CHECK (singleton)
);

INSERT INTO public.job_backend_state (singleton, backend, reason)
VALUES (TRUE, 'unavailable', 'migration_not_initialised')
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.job_queues (
  queue_name TEXT PRIMARY KEY
    CHECK (queue_name ~ '^[a-z][a-z0-9_]{2,63}$'),
  description TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pgmq_created BOOLEAN NOT NULL DEFAULT FALSE,
  backend_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.job_queues (queue_name, description) VALUES
  ('turfly_notifications', 'Transactional email, SMS and in-app delivery fan-out'),
  ('turfly_payment_events', 'Signed provider webhook processing and reconciliation'),
  ('turfly_cleanup', 'Hold expiry, stale draft and retention cleanup'),
  ('turfly_reports', 'Scheduled owner and platform report generation'),
  ('turfly_health', 'Internal queue and worker health probes')
ON CONFLICT (queue_name) DO NOTHING;

DROP TRIGGER IF EXISTS trg_job_queues_updated_at ON public.job_queues;
CREATE TRIGGER trg_job_queues_updated_at
  BEFORE UPDATE ON public.job_queues
  FOR EACH ROW EXECUTE FUNCTION public.job_set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Authoritative job ledger, audit and dead letters
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_name TEXT NOT NULL
    REFERENCES public.job_queues(queue_name) ON UPDATE CASCADE ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL
    CHECK (length(idempotency_key) BETWEEN 8 AND 200),
  job_type TEXT NOT NULL
    CHECK (job_type ~ '^[a-z][a-z0-9_.-]{2,80}$'),
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN (
      'queued', 'processing', 'retry_scheduled', 'succeeded',
      'dead_lettered', 'enqueue_failed', 'cancelled'
    )),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  pgmq_message_id BIGINT,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_attempt_at TIMESTAMPTZ,
  last_error_code TEXT,
  last_error_summary TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT background_jobs_idempotency_key_key
    UNIQUE (queue_name, idempotency_key),
  CONSTRAINT background_jobs_payload_safe_check
    CHECK (public.job_payload_is_safe(payload)),
  CONSTRAINT background_jobs_attempts_max_check
    CHECK (attempts <= max_attempts + 1),
  CONSTRAINT background_jobs_error_summary_length_check
    CHECK (last_error_summary IS NULL OR length(last_error_summary) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_background_jobs_status_scheduled
  ON public.background_jobs(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_background_jobs_queue_created
  ON public.background_jobs(queue_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_background_jobs_venue_created
  ON public.background_jobs(venue_id, created_at DESC)
  WHERE venue_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_background_jobs_type_created
  ON public.background_jobs(job_type, created_at DESC);

DROP TRIGGER IF EXISTS trg_background_jobs_updated_at ON public.background_jobs;
CREATE TRIGGER trg_background_jobs_updated_at
  BEFORE UPDATE ON public.background_jobs
  FOR EACH ROW EXECUTE FUNCTION public.job_set_updated_at();

CREATE TABLE IF NOT EXISTS public.job_audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id UUID REFERENCES public.background_jobs(id) ON DELETE CASCADE,
  queue_name TEXT NOT NULL,
  event TEXT NOT NULL
    CHECK (event IN (
      'enqueued', 'deduplicated', 'started', 'succeeded', 'retry_scheduled',
      'dead_lettered', 'discarded', 'replayed', 'enqueue_failed'
    )),
  attempt INTEGER,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(detail) = 'object' AND pg_column_size(detail) <= 4096),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_job_audit_log_job_created
  ON public.job_audit_log(job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_audit_log_queue_created
  ON public.job_audit_log(queue_name, created_at DESC);

CREATE TABLE IF NOT EXISTS public.dead_letter_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.background_jobs(id) ON DELETE SET NULL,
  queue_name TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  job_type TEXT NOT NULL,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INTEGER NOT NULL CHECK (attempts >= 0),
  last_error_code TEXT NOT NULL,
  last_error_summary TEXT,
  dead_lettered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  replayed_at TIMESTAMPTZ,
  replayed_by UUID,
  CONSTRAINT dead_letter_jobs_payload_safe_check
    CHECK (public.job_payload_is_safe(payload)),
  CONSTRAINT dead_letter_jobs_error_summary_length_check
    CHECK (last_error_summary IS NULL OR length(last_error_summary) <= 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dead_letter_jobs_open_job
  ON public.dead_letter_jobs(job_id)
  WHERE job_id IS NOT NULL AND replayed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_dead_letter_jobs_queue_created
  ON public.dead_letter_jobs(queue_name, dead_lettered_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Guarded pgmq enablement
-- ---------------------------------------------------------------------------
-- CREATE EXTENSION is attempted in its own subtransaction. A missing extension,
-- plan restriction or insufficient privilege is recorded instead of aborting
-- the migration. job_pgmq_available() remains the live source of truth, so an
-- extension enabled later (for example after a plan upgrade) is picked up.
DO $guard$
DECLARE
  v_reason TEXT;
  v_queue_reason TEXT;
  v_any_queue_error TEXT;
  v_queue TEXT;
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pgmq;
  EXCEPTION WHEN OTHERS THEN
    v_reason := left(SQLERRM, 500);
  END;

  IF public.job_pgmq_available() THEN
    FOREACH v_queue IN ARRAY ARRAY[
      'turfly_notifications',
      'turfly_payment_events',
      'turfly_cleanup',
      'turfly_reports',
      'turfly_health'
    ]::TEXT[] LOOP
      BEGIN
        IF to_regclass(format('pgmq.q_%s', v_queue)) IS NULL THEN
          EXECUTE 'SELECT pgmq.create($1::text)' USING v_queue;
        END IF;
        UPDATE public.job_queues
          SET pgmq_created = TRUE, backend_reason = NULL, updated_at = now()
          WHERE queue_name = v_queue;
      EXCEPTION WHEN OTHERS THEN
        v_queue_reason := left(SQLERRM, 500);
        v_any_queue_error := COALESCE(v_any_queue_error, v_queue_reason);
        UPDATE public.job_queues
          SET pgmq_created = FALSE, backend_reason = v_queue_reason, updated_at = now()
          WHERE queue_name = v_queue;
      END;
    END LOOP;

    UPDATE public.job_backend_state
      SET backend = 'pgmq', reason = v_any_queue_error, observed_at = now()
      WHERE singleton;
  ELSE
    v_reason := COALESCE(v_reason, 'pgmq_extension_unavailable');
    UPDATE public.job_backend_state
      SET backend = 'unavailable', reason = v_reason, observed_at = now()
      WHERE singleton;
    UPDATE public.job_queues
      SET pgmq_created = FALSE, backend_reason = v_reason, updated_at = now()
      WHERE enabled;
  END IF;
END;
$guard$;

-- ---------------------------------------------------------------------------
-- 5. Producer
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enqueue_job(
  p_queue_name TEXT,
  p_job_type TEXT,
  p_idempotency_key TEXT,
  p_payload JSONB DEFAULT '{}'::jsonb,
  p_venue_id UUID DEFAULT NULL,
  p_max_attempts INTEGER DEFAULT 5,
  p_delay_seconds INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_queue public.job_queues%ROWTYPE;
  v_job public.background_jobs%ROWTYPE;
  v_backend public.job_backend_state%ROWTYPE;
  v_message JSONB;
  v_message_id BIGINT;
  v_delay INTEGER;
  v_deduplicated BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_queue
  FROM public.job_queues
  WHERE queue_name = p_queue_name;

  IF NOT FOUND OR NOT v_queue.enabled THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'unknown_or_disabled_queue', 'backend', 'unavailable'
    );
  END IF;

  IF p_job_type IS NULL OR p_job_type !~ '^[a-z][a-z0-9_.-]{2,80}$' THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'invalid_job_type', 'backend', 'unavailable'
    );
  END IF;

  IF p_idempotency_key IS NULL
     OR length(p_idempotency_key) < 8
     OR length(p_idempotency_key) > 200 THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'invalid_idempotency_key', 'backend', 'unavailable'
    );
  END IF;

  IF p_payload IS NULL OR NOT public.job_payload_is_safe(p_payload) THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'unsafe_payload', 'backend', 'unavailable'
    );
  END IF;

  IF p_max_attempts IS NULL OR p_max_attempts < 1 OR p_max_attempts > 20 THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'invalid_max_attempts', 'backend', 'unavailable'
    );
  END IF;

  v_delay := GREATEST(0, LEAST(COALESCE(p_delay_seconds, 0), 86400));

  IF NOT public.job_pgmq_available() THEN
    SELECT * INTO v_backend FROM public.job_backend_state WHERE singleton;
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', COALESCE(v_backend.reason, 'pgmq_unavailable'),
      'backend', 'unavailable'
    );
  END IF;

  INSERT INTO public.background_jobs (
    queue_name, idempotency_key, job_type, venue_id, payload,
    status, attempts, max_attempts, scheduled_for
  )
  VALUES (
    p_queue_name, p_idempotency_key, p_job_type, p_venue_id, p_payload,
    'queued', 0, p_max_attempts, now() + make_interval(secs => v_delay)
  )
  ON CONFLICT (queue_name, idempotency_key) DO NOTHING
  RETURNING * INTO v_job;

  IF v_job.id IS NULL THEN
    SELECT * INTO v_job
    FROM public.background_jobs
    WHERE queue_name = p_queue_name AND idempotency_key = p_idempotency_key;

    IF v_job.status = 'dead_lettered' THEN
      RETURN jsonb_build_object(
        'ok', FALSE, 'reason', 'dead_lettered', 'deduplicated', TRUE,
        'job_id', v_job.id, 'message_id', v_job.pgmq_message_id,
        'status', v_job.status, 'backend', 'pgmq'
      );
    END IF;

    IF v_job.status = 'cancelled' THEN
      RETURN jsonb_build_object(
        'ok', FALSE, 'reason', 'job_cancelled', 'deduplicated', TRUE,
        'job_id', v_job.id, 'status', v_job.status, 'backend', 'pgmq'
      );
    END IF;

    IF v_job.status IN ('queued', 'processing', 'retry_scheduled', 'succeeded') THEN
      RETURN jsonb_build_object(
        'ok', TRUE, 'deduplicated', TRUE,
        'job_id', v_job.id, 'message_id', v_job.pgmq_message_id,
        'status', v_job.status, 'backend', 'pgmq'
      );
    END IF;

    -- enqueue_failed: retry the same idempotency key instead of creating a
    -- second ledger row.
    UPDATE public.background_jobs
    SET status = 'queued',
        attempts = 0,
        max_attempts = p_max_attempts,
        payload = p_payload,
        venue_id = p_venue_id,
        scheduled_for = now() + make_interval(secs => v_delay),
        last_error_code = NULL,
        last_error_summary = NULL,
        completed_at = NULL,
        updated_at = now()
    WHERE id = v_job.id
    RETURNING * INTO v_job;
  END IF;

  v_message := jsonb_build_object(
    'v', 1,
    'job_id', v_job.id,
    'job_type', v_job.job_type,
    'idempotency_key', v_job.idempotency_key,
    'venue_id', v_job.venue_id,
    'attempt', v_job.attempts,
    'max_attempts', v_job.max_attempts,
    'data', v_job.payload
  );

  BEGIN
    IF to_regclass(format('pgmq.q_%s', p_queue_name)) IS NULL THEN
      EXECUTE 'SELECT pgmq.create($1::text)' USING p_queue_name;
    END IF;

    IF v_delay > 0 THEN
      EXECUTE 'SELECT pgmq.send($1::text, $2::jsonb, $3::integer)'
        INTO v_message_id
        USING p_queue_name, v_message, v_delay;
    ELSE
      EXECUTE 'SELECT pgmq.send($1::text, $2::jsonb)'
        INTO v_message_id
        USING p_queue_name, v_message;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.background_jobs
    SET status = 'enqueue_failed',
        last_error_code = 'pgmq_send_failed',
        last_error_summary = left(SQLERRM, 500),
        updated_at = now()
    WHERE id = v_job.id;

    INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
    VALUES (
      v_job.id, p_queue_name, 'enqueue_failed', 0,
      jsonb_build_object('error_code', 'pgmq_send_failed')
    );

    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'enqueue_failed',
      'job_id', v_job.id, 'backend', 'pgmq'
    );
  END;

  UPDATE public.background_jobs
  SET pgmq_message_id = v_message_id,
      status = 'queued',
      scheduled_for = now() + make_interval(secs => v_delay),
      updated_at = now()
  WHERE id = v_job.id;

  INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
  VALUES (
    v_job.id, p_queue_name, 'enqueued', 0,
    jsonb_build_object(
      'msg_id', v_message_id,
      'delay_seconds', v_delay,
      'deduplicated', v_deduplicated
    )
  );

  RETURN jsonb_build_object(
    'ok', TRUE, 'deduplicated', FALSE,
    'job_id', v_job.id, 'message_id', v_message_id,
    'status', 'queued', 'backend', 'pgmq'
  );
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 6. Consumer: read, start and complete
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.read_jobs(
  p_queue_name TEXT,
  p_visibility_timeout_seconds INTEGER DEFAULT 120,
  p_batch_size INTEGER DEFAULT 10
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_queue public.job_queues%ROWTYPE;
  v_backend public.job_backend_state%ROWTYPE;
  v_vt INTEGER;
  v_qty INTEGER;
  v_messages JSONB;
BEGIN
  SELECT * INTO v_queue
  FROM public.job_queues
  WHERE queue_name = p_queue_name;

  IF NOT FOUND OR NOT v_queue.enabled THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'unknown_or_disabled_queue',
      'backend', 'unavailable', 'messages', '[]'::jsonb
    );
  END IF;

  IF NOT public.job_pgmq_available() THEN
    SELECT * INTO v_backend FROM public.job_backend_state WHERE singleton;
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', COALESCE(v_backend.reason, 'pgmq_unavailable'),
      'backend', 'unavailable', 'messages', '[]'::jsonb
    );
  END IF;

  IF to_regclass(format('pgmq.q_%s', p_queue_name)) IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'queue_missing',
      'backend', 'pgmq', 'messages', '[]'::jsonb
    );
  END IF;

  v_vt := GREATEST(5, LEAST(COALESCE(p_visibility_timeout_seconds, 120), 900));
  v_qty := GREATEST(1, LEAST(COALESCE(p_batch_size, 10), 25));

  BEGIN
    EXECUTE
      'SELECT COALESCE(jsonb_agg(m ORDER BY m.msg_id), ''[]''::jsonb) FROM pgmq.read($1::text, $2::integer, $3::integer) AS m'
      INTO v_messages
      USING p_queue_name, v_vt, v_qty;
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'queue_read_failed',
      'backend', 'pgmq', 'messages', '[]'::jsonb
    );
  END;

  RETURN jsonb_build_object(
    'ok', TRUE, 'backend', 'pgmq',
    'messages', COALESCE(v_messages, '[]'::jsonb)
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.start_job(
  p_queue_name TEXT,
  p_message_id BIGINT,
  p_job_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_job public.background_jobs%ROWTYPE;
BEGIN
  IF p_message_id IS NULL OR p_message_id <= 0 OR p_job_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'invalid_message', 'archive', TRUE,
      'backend', 'pgmq'
    );
  END IF;

  SELECT * INTO v_job
  FROM public.background_jobs
  WHERE id = p_job_id AND queue_name = p_queue_name
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'orphaned_message', 'archive', TRUE,
      'backend', 'pgmq'
    );
  END IF;

  IF v_job.status IN ('succeeded', 'dead_lettered', 'cancelled') THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'job_terminal', 'archive', TRUE,
      'job_id', v_job.id, 'status', v_job.status, 'backend', 'pgmq'
    );
  END IF;

  IF v_job.pgmq_message_id IS NOT NULL AND v_job.pgmq_message_id <> p_message_id THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'stale_message', 'archive', TRUE,
      'job_id', v_job.id, 'backend', 'pgmq'
    );
  END IF;

  UPDATE public.background_jobs
  SET status = 'processing',
      attempts = LEAST(attempts + 1, max_attempts + 1),
      pgmq_message_id = p_message_id,
      last_attempt_at = now(),
      updated_at = now()
  WHERE id = v_job.id
  RETURNING * INTO v_job;

  INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
  VALUES (
    v_job.id, v_job.queue_name, 'started', v_job.attempts,
    jsonb_build_object('msg_id', p_message_id)
  );

  IF v_job.attempts > v_job.max_attempts THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'attempts_exhausted', 'archive', FALSE,
      'job_id', v_job.id, 'job_type', v_job.job_type,
      'attempts', v_job.attempts, 'max_attempts', v_job.max_attempts,
      'backend', 'pgmq'
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE, 'backend', 'pgmq',
    'job_id', v_job.id,
    'job_type', v_job.job_type,
    'venue_id', v_job.venue_id,
    'idempotency_key', v_job.idempotency_key,
    'payload', v_job.payload,
    'attempts', v_job.attempts,
    'max_attempts', v_job.max_attempts
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.complete_job(
  p_queue_name TEXT,
  p_message_id BIGINT,
  p_job_id UUID,
  p_outcome TEXT,
  p_error_code TEXT DEFAULT NULL,
  p_error_summary TEXT DEFAULT NULL,
  p_retry_delay_seconds INTEGER DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_job public.background_jobs%ROWTYPE;
  v_outcome TEXT := lower(COALESCE(p_outcome, ''));
  v_delay INTEGER;
  v_message JSONB;
  v_new_message_id BIGINT;
  v_archive_ok BOOLEAN := FALSE;
  v_dead_id UUID := NULL;
  v_error_code TEXT := NULLIF(left(COALESCE(p_error_code, ''), 80), '');
  v_error_summary TEXT := NULLIF(left(COALESCE(p_error_summary, ''), 500), '');
BEGIN
  IF v_outcome NOT IN ('succeeded', 'retry', 'dead_letter', 'discard') THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'invalid_outcome', 'backend', 'pgmq'
    );
  END IF;

  v_delay := GREATEST(0, LEAST(COALESCE(p_retry_delay_seconds, 60), 86400));

  IF v_outcome = 'discard' THEN
    IF p_message_id IS NOT NULL AND p_message_id > 0 THEN
      BEGIN
        EXECUTE 'SELECT pgmq.archive($1::text, $2::bigint)'
          INTO v_archive_ok
          USING p_queue_name, p_message_id;
      EXCEPTION WHEN OTHERS THEN
        v_archive_ok := FALSE;
      END;
    END IF;

    IF p_job_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.background_jobs WHERE id = p_job_id) THEN
      INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
      VALUES (
        p_job_id, p_queue_name, 'discarded', NULL,
        jsonb_build_object('error_code', COALESCE(v_error_code, 'discarded'))
      );
    END IF;

    RETURN jsonb_build_object(
      'ok', TRUE, 'outcome', 'discard',
      'archived', v_archive_ok, 'backend', 'pgmq'
    );
  END IF;

  SELECT * INTO v_job
  FROM public.background_jobs
  WHERE id = p_job_id AND queue_name = p_queue_name
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_message_id IS NOT NULL AND p_message_id > 0 THEN
      BEGIN
        EXECUTE 'SELECT pgmq.archive($1::text, $2::bigint)'
          INTO v_archive_ok
          USING p_queue_name, p_message_id;
      EXCEPTION WHEN OTHERS THEN
        v_archive_ok := FALSE;
      END;
    END IF;

    RETURN jsonb_build_object(
      'ok', TRUE, 'outcome', 'discard', 'orphaned', TRUE,
      'archived', v_archive_ok, 'backend', 'pgmq'
    );
  END IF;

  IF v_job.status IN ('succeeded', 'dead_lettered', 'cancelled') THEN
    RETURN jsonb_build_object(
      'ok', TRUE, 'outcome', v_job.status, 'deduplicated', TRUE,
      'job_id', v_job.id, 'backend', 'pgmq'
    );
  END IF;

  IF v_outcome = 'succeeded' THEN
    UPDATE public.background_jobs
    SET status = 'succeeded',
        completed_at = now(),
        last_error_code = NULL,
        last_error_summary = NULL,
        updated_at = now()
    WHERE id = v_job.id;

    IF p_message_id IS NOT NULL AND p_message_id > 0 THEN
      BEGIN
        EXECUTE 'SELECT pgmq.archive($1::text, $2::bigint)'
          INTO v_archive_ok
          USING p_queue_name, p_message_id;
      EXCEPTION WHEN OTHERS THEN
        v_archive_ok := FALSE;
      END;
    END IF;

    INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
    VALUES (
      v_job.id, v_job.queue_name, 'succeeded', v_job.attempts,
      jsonb_build_object('msg_id', p_message_id, 'archived', v_archive_ok)
    );

    RETURN jsonb_build_object(
      'ok', TRUE, 'outcome', 'succeeded', 'job_id', v_job.id,
      'archived', v_archive_ok, 'backend', 'pgmq'
    );
  END IF;

  IF v_outcome = 'retry' AND v_job.attempts < v_job.max_attempts THEN
    v_message := jsonb_build_object(
      'v', 1,
      'job_id', v_job.id,
      'job_type', v_job.job_type,
      'idempotency_key', v_job.idempotency_key,
      'venue_id', v_job.venue_id,
      'attempt', v_job.attempts,
      'max_attempts', v_job.max_attempts,
      'data', v_job.payload
    );

    BEGIN
      IF to_regclass(format('pgmq.q_%s', p_queue_name)) IS NULL THEN
        EXECUTE 'SELECT pgmq.create($1::text)' USING p_queue_name;
      END IF;

      EXECUTE 'SELECT pgmq.send($1::text, $2::jsonb, $3::integer)'
        INTO v_new_message_id
        USING p_queue_name, v_message, v_delay;
    EXCEPTION WHEN OTHERS THEN
      -- The old message is deliberately not archived. It becomes visible again
      -- after its visibility timeout, so the job is delayed, never lost.
      UPDATE public.background_jobs
      SET status = 'retry_scheduled',
          scheduled_for = now(),
          last_error_code = COALESCE(v_error_code, 'retry_send_failed'),
          last_error_summary = COALESCE(v_error_summary, 'retry send failed'),
          updated_at = now()
      WHERE id = v_job.id;

      INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
      VALUES (
        v_job.id, v_job.queue_name, 'retry_scheduled', v_job.attempts,
        jsonb_build_object('error_code', 'retry_send_failed')
      );

      RETURN jsonb_build_object(
        'ok', FALSE, 'outcome', 'retry', 'reason', 'retry_send_failed',
        'job_id', v_job.id, 'backend', 'pgmq'
      );
    END;

    IF p_message_id IS NOT NULL AND p_message_id > 0 THEN
      BEGIN
        EXECUTE 'SELECT pgmq.archive($1::text, $2::bigint)'
          INTO v_archive_ok
          USING p_queue_name, p_message_id;
      EXCEPTION WHEN OTHERS THEN
        v_archive_ok := FALSE;
      END;
    END IF;

    UPDATE public.background_jobs
    SET status = 'retry_scheduled',
        pgmq_message_id = v_new_message_id,
        scheduled_for = now() + make_interval(secs => v_delay),
        last_error_code = COALESCE(v_error_code, 'job_retry'),
        last_error_summary = v_error_summary,
        updated_at = now()
    WHERE id = v_job.id;

    INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
    VALUES (
      v_job.id, v_job.queue_name, 'retry_scheduled', v_job.attempts,
      jsonb_build_object(
        'msg_id', v_new_message_id,
        'old_msg_id', p_message_id,
        'delay_seconds', v_delay,
        'archived', v_archive_ok
      )
    );

    RETURN jsonb_build_object(
      'ok', TRUE, 'outcome', 'retry', 'job_id', v_job.id,
      'message_id', v_new_message_id, 'delay_seconds', v_delay,
      'attempts', v_job.attempts, 'max_attempts', v_job.max_attempts,
      'backend', 'pgmq'
    );
  END IF;

  -- Dead letter: either an explicit failure or a retry that exhausted attempts.
  INSERT INTO public.dead_letter_jobs (
    job_id, queue_name, idempotency_key, job_type, venue_id, payload,
    attempts, last_error_code, last_error_summary
  )
  VALUES (
    v_job.id, v_job.queue_name, v_job.idempotency_key, v_job.job_type,
    v_job.venue_id, v_job.payload, v_job.attempts,
    COALESCE(
      v_error_code,
      CASE WHEN v_outcome = 'retry' THEN 'max_attempts_reached' ELSE 'job_failed' END
    ),
    v_error_summary
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_dead_id;

  UPDATE public.background_jobs
  SET status = 'dead_lettered',
      completed_at = now(),
      last_error_code = COALESCE(
        v_error_code,
        CASE WHEN v_outcome = 'retry' THEN 'max_attempts_reached' ELSE 'job_failed' END
      ),
      last_error_summary = v_error_summary,
      updated_at = now()
  WHERE id = v_job.id;

  IF p_message_id IS NOT NULL AND p_message_id > 0 THEN
    BEGIN
      EXECUTE 'SELECT pgmq.archive($1::text, $2::bigint)'
        INTO v_archive_ok
        USING p_queue_name, p_message_id;
    EXCEPTION WHEN OTHERS THEN
      v_archive_ok := FALSE;
    END;
  END IF;

  INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
  VALUES (
    v_job.id, v_job.queue_name, 'dead_lettered', v_job.attempts,
    jsonb_build_object(
      'dead_letter_id', v_dead_id,
      'msg_id', p_message_id,
      'archived', v_archive_ok,
      'error_code', COALESCE(v_error_code, 'job_failed')
    )
  );

  RETURN jsonb_build_object(
    'ok', TRUE, 'outcome', 'dead_letter', 'job_id', v_job.id,
    'dead_letter_id', v_dead_id, 'attempts', v_job.attempts,
    'max_attempts', v_job.max_attempts, 'archived', v_archive_ok,
    'backend', 'pgmq'
  );
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 7. Manual dead-letter replay (service role only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.replay_dead_letter(
  p_dead_letter_id UUID,
  p_replayed_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_dead public.dead_letter_jobs%ROWTYPE;
  v_job public.background_jobs%ROWTYPE;
  v_backend public.job_backend_state%ROWTYPE;
  v_message JSONB;
  v_message_id BIGINT;
BEGIN
  SELECT * INTO v_dead
  FROM public.dead_letter_jobs
  WHERE id = p_dead_letter_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'not_found');
  END IF;

  IF v_dead.replayed_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'already_replayed');
  END IF;

  IF v_dead.job_id IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'orphaned_dead_letter');
  END IF;

  IF NOT public.job_pgmq_available() THEN
    SELECT * INTO v_backend FROM public.job_backend_state WHERE singleton;
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', COALESCE(v_backend.reason, 'pgmq_unavailable'),
      'backend', 'unavailable'
    );
  END IF;

  SELECT * INTO v_job
  FROM public.background_jobs
  WHERE id = v_dead.job_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'job_missing');
  END IF;

  UPDATE public.background_jobs
  SET status = 'queued',
      attempts = 0,
      pgmq_message_id = NULL,
      scheduled_for = now(),
      last_error_code = NULL,
      last_error_summary = NULL,
      completed_at = NULL,
      updated_at = now()
  WHERE id = v_job.id
  RETURNING * INTO v_job;

  v_message := jsonb_build_object(
    'v', 1,
    'job_id', v_job.id,
    'job_type', v_job.job_type,
    'idempotency_key', v_job.idempotency_key,
    'venue_id', v_job.venue_id,
    'attempt', 0,
    'max_attempts', v_job.max_attempts,
    'data', v_job.payload
  );

  BEGIN
    IF to_regclass(format('pgmq.q_%s', v_job.queue_name)) IS NULL THEN
      EXECUTE 'SELECT pgmq.create($1::text)' USING v_job.queue_name;
    END IF;

    EXECUTE 'SELECT pgmq.send($1::text, $2::jsonb)'
      INTO v_message_id
      USING v_job.queue_name, v_message;
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.background_jobs
    SET status = 'enqueue_failed',
        last_error_code = 'replay_send_failed',
        last_error_summary = left(SQLERRM, 500),
        updated_at = now()
    WHERE id = v_job.id;

    RETURN jsonb_build_object(
      'ok', FALSE, 'reason', 'replay_send_failed', 'job_id', v_job.id
    );
  END;

  UPDATE public.background_jobs
  SET pgmq_message_id = v_message_id, updated_at = now()
  WHERE id = v_job.id;

  UPDATE public.dead_letter_jobs
  SET replayed_at = now(), replayed_by = p_replayed_by
  WHERE id = v_dead.id;

  INSERT INTO public.job_audit_log (job_id, queue_name, event, attempt, detail)
  VALUES (
    v_job.id, v_job.queue_name, 'replayed', 0,
    jsonb_build_object('dead_letter_id', v_dead.id, 'msg_id', v_message_id)
  );

  RETURN jsonb_build_object(
    'ok', TRUE, 'job_id', v_job.id,
    'message_id', v_message_id, 'backend', 'pgmq'
  );
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 8. Queue health
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.job_queue_health()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_backend public.job_backend_state%ROWTYPE;
  v_available BOOLEAN;
  v_queue public.job_queues%ROWTYPE;
  v_rows JSONB := '[]'::jsonb;
  v_total_depth BIGINT := 0;
  v_total_dead BIGINT := 0;
  v_global_oldest TIMESTAMPTZ;
  v_depth BIGINT;
  v_oldest TIMESTAMPTZ;
  v_newest TIMESTAMPTZ;
  v_processing BIGINT;
  v_dead BIGINT;
  v_stalled BIGINT;
  v_last_success TIMESTAMPTZ;
  v_last_failure TIMESTAMPTZ;
  v_status TEXT;
  v_reason TEXT;
  v_age BIGINT;
  v_any_degraded BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_backend FROM public.job_backend_state WHERE singleton;
  v_available := public.job_pgmq_available();

  FOR v_queue IN SELECT * FROM public.job_queues ORDER BY queue_name LOOP
    v_depth := NULL;
    v_oldest := NULL;
    v_newest := NULL;
    v_processing := NULL;
    v_status := 'unavailable';
    v_reason := NULL;

    SELECT
      count(*) FILTER (WHERE status = 'dead_lettered'),
      max(completed_at) FILTER (WHERE status = 'succeeded'),
      max(last_attempt_at) FILTER (WHERE status IN ('processing', 'retry_scheduled')),
      count(*) FILTER (WHERE status = 'processing' AND updated_at < now() - interval '15 minutes')
        + count(*) FILTER (WHERE status = 'retry_scheduled' AND scheduled_for < now() - interval '15 minutes')
    INTO v_dead, v_last_success, v_last_failure, v_stalled
    FROM public.background_jobs
    WHERE queue_name = v_queue.queue_name;

    IF NOT v_queue.enabled THEN
      v_status := 'paused';
      v_reason := 'queue_disabled';
    ELSIF NOT v_available THEN
      v_status := 'unavailable';
      v_reason := COALESCE(v_queue.backend_reason, v_backend.reason, 'pgmq_unavailable');
    ELSIF to_regclass(format('pgmq.q_%s', v_queue.queue_name)) IS NULL THEN
      v_status := 'degraded';
      v_reason := COALESCE(v_queue.backend_reason, 'queue_missing');
    ELSE
      BEGIN
        EXECUTE format(
          'SELECT count(*), min(enqueued_at), max(enqueued_at), count(*) FILTER (WHERE vt > now()) FROM pgmq.%I',
          'q_' || v_queue.queue_name
        )
        INTO v_depth, v_oldest, v_newest, v_processing;
        v_status := 'ok';
      EXCEPTION WHEN OTHERS THEN
        v_status := 'degraded';
        v_reason := 'queue_unreadable';
      END;
    END IF;

    v_age := CASE
      WHEN v_oldest IS NOT NULL
        THEN GREATEST(0, floor(extract(epoch FROM now() - v_oldest))::BIGINT)
      ELSE NULL
    END;

    IF v_status = 'ok' AND (
      (v_age IS NOT NULL AND v_age > 900)
      OR COALESCE(v_stalled, 0) > 0
    ) THEN
      v_status := 'degraded';
      v_reason := CASE
        WHEN v_age IS NOT NULL AND v_age > 900 THEN 'oldest_job_age_exceeded'
        ELSE 'stalled_jobs'
      END;
    END IF;

    IF v_status = 'degraded' THEN
      v_any_degraded := TRUE;
    END IF;

    v_total_depth := v_total_depth + COALESCE(v_depth, 0);
    v_total_dead := v_total_dead + COALESCE(v_dead, 0);
    IF v_oldest IS NOT NULL
       AND (v_global_oldest IS NULL OR v_oldest < v_global_oldest) THEN
      v_global_oldest := v_oldest;
    END IF;

    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'queue_name', v_queue.queue_name,
      'description', v_queue.description,
      'enabled', v_queue.enabled,
      'status', v_status,
      'reason', v_reason,
      'depth', v_depth,
      'oldest_age_seconds', v_age,
      'newest_enqueued_at', v_newest,
      'processing', v_processing,
      'stalled_jobs', COALESCE(v_stalled, 0),
      'dead_letters', COALESCE(v_dead, 0),
      'last_success_at', v_last_success,
      'last_failure_at', v_last_failure
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'ok', v_available,
    'status', CASE
      WHEN NOT v_available THEN 'unavailable'
      WHEN v_any_degraded OR v_total_dead > 0 THEN 'degraded'
      ELSE 'ok'
    END,
    'backend', CASE WHEN v_available THEN 'pgmq' ELSE 'unavailable' END,
    'reason', CASE
      WHEN v_available THEN NULL
      ELSE COALESCE(v_backend.reason, 'pgmq_unavailable')
    END,
    'checked_at', now(),
    'queues', v_rows,
    'totals', jsonb_build_object(
      'depth', v_total_depth,
      'dead_letters', v_total_dead,
      'oldest_age_seconds', CASE
        WHEN v_global_oldest IS NOT NULL
          THEN GREATEST(0, floor(extract(epoch FROM now() - v_global_oldest))::BIGINT)
        ELSE NULL
      END
    )
  );
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 9. Service-role only access
-- ---------------------------------------------------------------------------
ALTER TABLE public.job_backend_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.background_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dead_letter_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS job_backend_state_service_role ON public.job_backend_state;
DROP POLICY IF EXISTS job_queues_service_role ON public.job_queues;
DROP POLICY IF EXISTS background_jobs_service_role ON public.background_jobs;
DROP POLICY IF EXISTS job_audit_log_service_role ON public.job_audit_log;
DROP POLICY IF EXISTS dead_letter_jobs_service_role ON public.dead_letter_jobs;

CREATE POLICY job_backend_state_service_role ON public.job_backend_state
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY job_queues_service_role ON public.job_queues
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY background_jobs_service_role ON public.background_jobs
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY job_audit_log_service_role ON public.job_audit_log
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY dead_letter_jobs_service_role ON public.dead_letter_jobs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

REVOKE ALL ON TABLE public.job_backend_state FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.job_queues FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.background_jobs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.job_audit_log FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.dead_letter_jobs FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.job_backend_state TO service_role;
GRANT ALL ON TABLE public.job_queues TO service_role;
GRANT ALL ON TABLE public.background_jobs TO service_role;
GRANT ALL ON TABLE public.job_audit_log TO service_role;
GRANT ALL ON TABLE public.dead_letter_jobs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.job_audit_log_id_seq TO service_role;

REVOKE ALL ON FUNCTION public.job_payload_is_safe(JSONB)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.job_pgmq_available()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.job_set_updated_at()
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.enqueue_job(TEXT, TEXT, TEXT, JSONB, UUID, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_jobs(TEXT, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_job(TEXT, BIGINT, UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_job(TEXT, BIGINT, UUID, TEXT, TEXT, TEXT, INTEGER)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.replay_dead_letter(UUID, UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.job_queue_health()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.job_payload_is_safe(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.job_pgmq_available() TO service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_job(TEXT, TEXT, TEXT, JSONB, UUID, INTEGER, INTEGER)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.read_jobs(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_job(TEXT, BIGINT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_job(TEXT, BIGINT, UUID, TEXT, TEXT, TEXT, INTEGER)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.replay_dead_letter(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.job_queue_health() TO service_role;

-- ---------------------------------------------------------------------------
-- 10. Documentation
-- ---------------------------------------------------------------------------
COMMENT ON TABLE public.job_backend_state IS
  'Singleton pgmq capability snapshot. reason is a safe operational string such as pgmq_extension_unavailable or permission denied; it never contains credentials.';

COMMENT ON TABLE public.job_queues IS
  'Turfly queue registry. pgmq_created is FALSE when the guarded extension step could not create the queue. Health reports the reason instead of pretending the queue exists.';

COMMENT ON TABLE public.background_jobs IS
  'Authoritative logical job ledger. Consumers read job type, payload and max attempts from this table, never from the queue message. Unique (queue_name, idempotency_key) makes producers idempotent.';

COMMENT ON TABLE public.job_audit_log IS
  'Append-only job lifecycle audit. It stores identifiers, attempts and safe error codes only; never payloads or PII.';

COMMENT ON TABLE public.dead_letter_jobs IS
  'Dead letters with a safe payload snapshot for manual replay. One open dead letter per job; replay_dead_letter() resets the job and enqueues a fresh message.';

COMMENT ON FUNCTION public.enqueue_job(TEXT, TEXT, TEXT, JSONB, UUID, INTEGER, INTEGER) IS
  'Service-role producer. Inserts the idempotent ledger row then sends to pgmq. Fails closed with the recorded backend reason when pgmq is unavailable.';

COMMENT ON FUNCTION public.read_jobs(TEXT, INTEGER, INTEGER) IS
  'Service-role consumer read. Returns a JSON array of pgmq messages with a visibility timeout. Never invents messages when the backend is unavailable.';

COMMENT ON FUNCTION public.start_job(TEXT, BIGINT, UUID) IS
  'Marks a job processing, increments attempts and returns the authoritative job type, payload and tenant tag from background_jobs. Stale and terminal messages are reported for archival.';

COMMENT ON FUNCTION public.complete_job(TEXT, BIGINT, UUID, TEXT, TEXT, TEXT, INTEGER) IS
  'Acknowledges, retries with delay, discards or dead-letters a message. Retry sends the replacement before archiving the old message, so a send failure never loses the job.';

COMMENT ON FUNCTION public.job_queue_health() IS
  'Service-role queue health: live pgmq availability, per-queue depth, oldest job age, processing count, stalled jobs, dead letters and last success/failure timestamps. No PII.';

COMMENT ON FUNCTION public.replay_dead_letter(UUID, UUID) IS
  'Service-role manual replay of an open dead letter. Resets attempts, clears the terminal state and enqueues a fresh message.';

-- ---------------------------------------------------------------------------
-- 11. PostgREST schema reload
-- ---------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

