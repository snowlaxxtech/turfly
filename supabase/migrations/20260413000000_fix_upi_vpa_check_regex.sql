-- Fix PostgreSQL POSIX regex repetition bound > 255 on venue_payment_accounts.upi_vpa.
-- 20260317000000_cashfree_upi_payments.sql used {2,256}, which exceeds Postgres DUP_MAX (255)
-- and raises SQLSTATE 2201B ("invalid regular expression: invalid repetition count(s)") on write.

ALTER TABLE public.venue_payment_accounts
  DROP CONSTRAINT IF EXISTS venue_payment_accounts_upi_vpa_format_check;

ALTER TABLE public.venue_payment_accounts
  ADD CONSTRAINT venue_payment_accounts_upi_vpa_format_check
  CHECK (
    upi_vpa IS NULL
    OR (
      char_length(upi_vpa) <= 320
      AND upi_vpa ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z0-9]{2,64}$'
    )
  );
