import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const migrationsDir = fileURLToPath(new URL('../../../../supabase/migrations/', import.meta.url));

function migration(name: string): string {
  return readFileSync(path.join(migrationsDir, name), 'utf8');
}

function functionBody(sql: string, functionName: string): string {
  const start = sql.indexOf(`FUNCTION public.${functionName}(`);
  expect(start, `${functionName} should exist`).toBeGreaterThanOrEqual(0);
  const bodyEnd = sql.indexOf('$$;', start);
  expect(bodyEnd, `${functionName} should close its body`).toBeGreaterThan(start);
  return sql.slice(start, bodyEnd);
}

const initialSchema = migration('20250101000000_initial_schema.sql');
const hardening = migration('20260101000000_production_hardening.sql');
const entitlements = migration('20260201000000_platform_entitlements.sql');
const advance = migration('20260321000000_advance_upi_payments.sql');

describe('double-booking inventory assumptions (static migration invariants)', () => {
  it('keeps a GiST exclusion constraint on live court bookings', () => {
    expect(initialSchema).toMatch(
      /CONSTRAINT exclude_overlapping_court_bookings[\s\S]*?EXCLUDE USING gist \([\s\S]*?court_id WITH =,[\s\S]*?time_range WITH &&/,
    );
    expect(initialSchema).toContain("WHERE (status IN ('confirmed', 'held', 'pending_payment'))");
    expect(initialSchema).toContain("tstzrange(starts_at, ends_at, '[)')");
  });

  it('keeps a GiST exclusion constraint on live holds', () => {
    expect(entitlements).toMatch(
      /CONSTRAINT exclude_overlapping_holds[\s\S]*?EXCLUDE USING gist \([\s\S]*?court_id WITH =,[\s\S]*?tstzrange\(starts_at, ends_at, '\[\)'\) WITH &&/,
    );
    expect(hardening).toMatch(/hold_expires_at TIMESTAMPTZ NOT NULL DEFAULT now\(\) \+ INTERVAL '10 minutes'/);
  });

  it('serialises hold creation per court before checking conflicts', () => {
    const hold = functionBody(entitlements, 'create_booking_hold');
    expect(hold).toContain('pg_advisory_xact_lock(hashtextextended(p_court_id::TEXT, 0))');
    expect(hold.indexOf('pg_advisory_xact_lock')).toBeLessThan(hold.indexOf('SELECT EXISTS'));
    expect(hold).toMatch(/FROM public\.bookings b[\s\S]*?status IN \('held','pending_payment','confirmed','checked_in','completed'\)/);
    expect(hold).toMatch(/FROM public\.booking_holds h[\s\S]*?hold_expires_at > now\(\)/);
    expect(hold).toMatch(/FROM public\.venue_closures c/);
    expect(hold).toContain("now() + INTERVAL '10 minutes'");
  });

  it('rechecks the exclusion on booking confirmation and releases the hold', () => {
    const confirm = functionBody(entitlements, 'confirm_booking_from_hold');
    expect(confirm).toMatch(/EXCEPTION WHEN unique_violation OR exclusion_violation/);
    expect(confirm).toMatch(/DELETE FROM public\.booking_holds WHERE id = p_hold_id/);
  });

  it('never exposes guest contact fields in the public availability payload', () => {
    const availability = functionBody(entitlements, 'public_venue_day');
    expect(availability).not.toMatch(/customer_(name|phone|email)/i);
    expect(availability).not.toMatch(/lookup_token/i);
    expect(availability).toContain("'kind', 'booking'");
    expect(availability).toContain("'kind', 'hold'");
    expect(availability).toContain("'kind', 'closure'");
  });

  it('only allows holds through server-side RPCs, not direct inserts', () => {
    expect(hardening).toMatch(/holds_insert_via_rpc_only[\s\S]*?FOR INSERT WITH CHECK \(false\)/);
    expect(hardening).toMatch(/ALTER TABLE public\.booking_holds ENABLE ROW LEVEL SECURITY/);
  });

  it('grants public availability reads without granting table access', () => {
    expect(entitlements).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.public_venue_day\(TEXT, DATE\) TO anon, authenticated/,
    );
    expect(entitlements).toMatch(/REVOKE ALL ON FUNCTION public\.public_venue_day\(TEXT, DATE\) FROM PUBLIC/);
  });
});

describe('advance UPI collection invariants (static migration invariants)', () => {
  it('computes the advance server-side from the venue percentage and outstanding balance', () => {
    const fn = functionBody(advance, 'create_upi_qr_advance_payment');
    expect(fn).toMatch(/v_percent := COALESCE\(v_venue\.advance_percent, 100\)/);
    expect(fn).toMatch(/v_outstanding := GREATEST\(v_total - v_collected, 0\)/);
    expect(fn).toMatch(/LEAST\(CEIL\(v_total \* v_percent \/ 100\.0\)::BIGINT, v_outstanding\)/);
    expect(fn).toContain("provider = 'upi_qr'");
    expect(fn).toContain("kyc_status = 'verified'");
    expect(fn).toContain('service_role_required');
  });

  it('does not mark a booking paid when a manual capture is partial', () => {
    const fn = functionBody(advance, 'verify_upi_payment_manually');
    expect(fn).toMatch(/v_balance := GREATEST\(v_total - v_collected, 0\)/);
    expect(fn).toMatch(/CASE WHEN v_balance <= 0 THEN 'paid'::public\.payment_status ELSE 'pending'::public\.payment_status END/);
    expect(fn).not.toMatch(/payment_status = 'paid',\s*payment_expires_at = NULL/);
  });

  it('keeps advance RPCs closed to anonymous callers', () => {
    expect(advance).toMatch(
      /REVOKE ALL ON FUNCTION public\.create_upi_qr_advance_payment\(UUID, TIMESTAMPTZ\) FROM PUBLIC, anon, authenticated/,
    );
    expect(advance).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.create_upi_qr_advance_payment\(UUID, TIMESTAMPTZ\) TO service_role/,
    );
  });
});

describe('runtime concurrency integration (requires a real non-production database)', () => {
  it.skip('two parallel hold requests for the same court and time return one 201 and one 409', () => {
    // Run the guarded Playwright contract instead:
    // E2E_ALLOW_BOOKING_WRITES=1
    // E2E_CONCURRENCY_HOLD_JSON='{"slug":"...","court_id":"...","sport_slug":"...","date":"YYYY-MM-DD","start_time":"HH:MM","duration_minutes":60}'
    // npx playwright test e2e/booking-concurrency.spec.ts
    //
    // The test creates two real holds. They expire after ten minutes and never
    // create a booking, so it must only run against a disposable project.
  });
});
