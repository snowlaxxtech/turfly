const { Client } = require('pg');

async function main() {
  const client = new Client({
    connectionString: process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  const tables = await client.query(
    `select tablename from pg_tables where schemaname='public' and tablename = any($1::text[]) order by 1`,
    [['venues', 'subscription_plans', 'platform_settings', 'bookings', 'coupons']]
  );
  console.log('tables:', tables.rows.map((r) => r.tablename).join(', ') || 'none');
  const views = await client.query(
    `select table_name from information_schema.views where table_schema='public' and table_name='public_venues'`
  );
  console.log('public_venues view:', views.rows.length ? 'yes' : 'no');
  const grants = await client.query(
    `select grantee, privilege_type from information_schema.role_table_grants where table_schema='public' and table_name='subscription_plans' order by 1,2`
  );
  console.log('plans grants:', grants.rows.map((r) => `${r.grantee}:${r.privilege_type}`).join(', ') || 'none');
  const counts = await client.query('select count(*)::int as plans from public.subscription_plans');
  console.log('plans rows:', counts.rows[0].plans);
  await client.end();
}

main().catch((err) => {
  console.error('check failed:', err.message);
  process.exit(1);
});
