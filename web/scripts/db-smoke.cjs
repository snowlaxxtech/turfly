/* Adversarial database smoke test. Runs in one transaction and rolls back. */
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

function resolveDbUrl() {
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  const webDir = path.resolve(__dirname, '..');
  for (const file of ['.env.local', '.env']) {
    const full = path.join(webDir, file);
    if (!fs.existsSync(full)) continue;
    for (const raw of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const s = raw.trim();
      if (!s || s.startsWith('#')) continue;
      const eq = s.indexOf('=');
      if (eq > 0 && s.slice(0, eq).trim() === 'SUPABASE_DB_URL') {
        const val = s.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
        if (val) return val;
      }
    }
  }
  return '';
}

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
let passed = 0;
let failed = 0;

function record(ok, label, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL ${label}${detail ? `: ${detail}` : ''}`);
  }
}

async function setClaims(client, sub, role, extra = {}) {
  await client.query(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify({ sub, role, ...extra }),
  ]);
}

async function expectError(client, label, fn) {
  await client.query('savepoint expected_error');
  try {
    await fn();
    record(false, label, 'no error thrown');
  } catch {
    record(true, label);
  } finally {
    await client.query('rollback to savepoint expected_error');
    await client.query('reset role');
    await client.query(`select set_config('request.jwt.claims', '{}', true)`);
  }
}

async function main() {
  const connectionString = resolveDbUrl();
  if (!connectionString || connectionString.includes('[YOUR-DATABASE-PASSWORD]') || connectionString.includes('<password>')) {
    throw new Error('SUPABASE_DB_URL is missing or still contains a password placeholder in web/.env.');
  }
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 20000,
  });
  await client.connect();
  await client.query(`delete from public.venues where slug = 'turfly-demo-arena'`);
  await client.query('begin');

  const userInsert = `insert into auth.users
    (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
     raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2,
     crypt('smoke-test', gen_salt('bf')), now(), '{}', '{}', now(), now())
    on conflict (id) do nothing`;
  await client.query(userInsert, [A, `smoke-a-${Date.now()}@turfly.local`]);
  await client.query(userInsert, [B, `smoke-b-${Date.now()}@turfly.local`]);
  await client.query(`insert into public.profiles (id, full_name) values ($1,'Smoke A'),($2,'Smoke B') on conflict (id) do nothing`, [A, B]);

  const venue = await client.query(
    `insert into public.venues (id, owner_user_id, name, slug, status, locality, city, state, address,
      starting_price_paise, public_phone, cover_image, sports, timezone)
     values
      ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', $1, 'Smoke Draft', 'smoke-draft', 'draft', 'Adyar','Chennai','TN','1 Smoke Road',80000,'+91 9000000001','https://example.com/a.jpg',array['football-5'],'Asia/Kolkata'),
      ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', $2, 'Smoke Booking', 'smoke-booking', 'approved','Adyar','Chennai','TN','2 Smoke Road',80000,'+91 9000000002','https://example.com/b.jpg',array['football-5'],'Asia/Kolkata'),
      ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', $2, 'Smoke Draft B', 'smoke-draft-b', 'draft','Adyar','Chennai','TN','3 Smoke Road',80000,'+91 9000000003','https://example.com/c.jpg',array['football-5'],'Asia/Kolkata')
     returning id, slug`,
    [A, B]
  );
  const venueB = venue.rows.find((v) => v.slug === 'smoke-booking').id;
  await client.query(`insert into public.venue_members (venue_id, user_id, role) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',$1,'owner'), ($2,$3,'owner') on conflict do nothing`, [A, venueB, B]);
  await client.query(`insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
    values ($1,'starter','active',99900,now(),now()+interval '1 month') on conflict (venue_id) do update set status='active'`, [venueB]);
  const court = await client.query(`insert into public.courts (venue_id, name, supported_sports, default_duration_minutes)
    values ($1,'Smoke Court',array['football-5'],60) returning id`, [venueB]);
  const courtId = court.rows[0].id;
  await client.query(`insert into public.operating_hours (venue_id, weekday, open_time, close_time) select $1,g,'06:00','23:00' from generate_series(0,6) g`, [venueB]);
  await client.query(`insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
    values ($1,'Smoke Base','default',80000,0)`, [venueB]);

  // 1. Cross-tenant isolation (anonymous cannot read another owner's draft)
  await setClaims(client, null, 'anon');
  await client.query('set local role anon');
  const cross = await client.query(`select count(*)::int as n from public.venues where slug = 'smoke-draft-b'`);
  record(cross.rows[0].n === 0, 'RLS hides another owner venue draft');
  await client.query('reset role');
  await client.query(`select set_config('request.jwt.claims', '{}', true)`);

  // 2. Self-approval blocked
  await setClaims(client, A, 'authenticated');
  await client.query('set local role authenticated');
  await expectError(client, 'owner cannot self-approve venue', async () => {
    await client.query(`update public.venues set status='approved' where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'`);
  });

  // 3. Public visibility is entitlement-gated
  await client.query('reset role');
  await setClaims(client, null, 'anon');
  await client.query('set local role anon');
  const pub1 = await client.query(`select count(*)::int as n from public.public_venues where slug='smoke-booking'`);
  record(pub1.rows[0].n === 1, 'approved + active plan is public');
  await client.query('reset role');
  await client.query(`update public.subscriptions set status='expired' where venue_id=$1`, [venueB]);
  await client.query('set local role anon');
  const pub2 = await client.query(`select count(*)::int as n from public.public_venues where slug='smoke-booking'`);
  record(pub2.rows[0].n === 0, 'expired subscription hides venue');
  await client.query('reset role');
  await client.query(`update public.subscriptions set status='active', current_period_end=now()+interval '1 month' where venue_id=$1`, [venueB]);

  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await setClaims(client, null, 'anon');
  await client.query('set local role anon');
  const hold = await client.query(`select public.create_booking_hold('smoke-booking',$1,'football-5',$2,'10:00',60) as h`, [courtId, date]);
  record(Boolean(hold.rows[0].h?.hold_id), 'guest hold succeeds');
  const holdId = hold.rows[0].h.hold_id;
  await expectError(client, 'overlapping hold rejected', async () => {
    await client.query(`select public.create_booking_hold('smoke-booking',$1,'football-5',$2,'10:00',60)`, [courtId, date]);
  });
  await expectError(client, 'double confirmation rejected after hold consumed', async () => {
    await client.query(`select public.confirm_booking_from_hold($1,'Smoke Guest','+919000000009',null,10,null,'pay_at_venue','marketplace',null)`, [holdId]);
    await client.query(`select public.confirm_booking_from_hold($1,'Smoke Guest','+919000000009',null,10,null,'pay_at_venue','marketplace',null)`, [holdId]);
  });

  // 4. Manual booking conflicts with the confirmed guest booking
  await client.query('reset role');
  await setClaims(client, B, 'authenticated');
  await client.query('set local role authenticated');
  await expectError(client, 'manual booking respects online inventory', async () => {
    await client.query(`select public.create_manual_booking($1,$2,'football-5',$3,'10:00',60,'Walk In','9000000010',null,'manual_walk_in')`, [venueB, courtId, date]);
  });

  // 5. Coupon discount is server-side and snapshotted
  await client.query('reset role');
  await client.query(`insert into public.coupons (venue_id, code, discount_percent, max_discount_paise, created_by)
    values ($1,'SMOKE10',10,50000,$2)`, [venueB, B]);
  await setClaims(client, null, 'anon');
  await client.query('set local role anon');
  const hold2 = await client.query(`select public.create_booking_hold('smoke-booking',$1,'football-5',$2,'12:00',60) as h`, [courtId, date]);
  const h2 = hold2.rows[0].h;
  const confirmed = await client.query(`select public.confirm_booking_from_hold($1,'Coupon Guest','+919000000011',null,10,null,'pay_at_venue','marketplace',null,'SMOKE10') as r`, [h2.hold_id]);
  console.log('confirm rows:', JSON.stringify(confirmed.rows));
  const result = confirmed.rows[0]?.r;
  if (!result) { record(false, 'coupon confirmation returned a booking'); } else {
  record(result.discount_paise === 8000 && result.amount_paise === 72000, 'coupon applies a 10% discount', JSON.stringify(result));
  }
  await client.query('reset role');
  const discountRow = await client.query(`select discount_paise, total_amount_paise from public.bookings where id=$1`, [result.booking_id]);
  record(Number(discountRow.rows[0].discount_paise) === 8000 && Number(discountRow.rows[0].total_amount_paise) === 72000, 'booking stores discount snapshot');

  // 6. Subscription lifecycle is AAL2-gated, audited and non-destructive
  await client.query('reset role');
  await client.query(`update public.subscriptions set current_period_end=now()-interval '1 day' where venue_id=$1`, [venueB]);
  await client.query(`insert into public.platform_roles (user_id, role) values ($1,'platform_admin') on conflict do nothing`, [A]);
  await setClaims(client, A, 'authenticated', { aal: 'aal1' });
  await client.query('set local role authenticated');
  await expectError(client, 'platform admin mutation without AAL2 MFA is blocked', async () => {
    await client.query(`select public.run_subscription_lifecycle()`);
  });
  await setClaims(client, A, 'authenticated', { aal: 'aal2' });
  await client.query('set local role authenticated');
  const lifecycle = await client.query(`select public.run_subscription_lifecycle() as r`);
  const sub = await client.query(`select status from public.subscriptions where venue_id=$1`, [venueB]);
  record(lifecycle.rows[0].r.past_due >= 1 && sub.rows[0].status === 'past_due', 'lifecycle moves lapse to past_due');
  const bookingCount = await client.query(`select count(*)::int as n from public.bookings where venue_id=$1`, [venueB]);
  record(bookingCount.rows[0].n >= 1, 'lifecycle preserves historical bookings');

  await client.query('reset role');
  await client.query('rollback');
  await client.end();
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error('SMOKE FAILED:', err.message);
  process.exit(1);
});
