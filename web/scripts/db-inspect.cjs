const { Client } = require('pg');

async function main() {
  const client = new Client({
    connectionString: process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  const rls = await client.query(`select relrowsecurity, relforcerowsecurity from pg_class where oid='public.venues'::regclass`);
  console.log('venues RLS:', rls.rows[0]);
  const policies = await client.query(`select policyname, cmd, qual from pg_policies where schemaname='public' and tablename='venues' order by policyname`);
  for (const p of policies.rows) console.log('policy:', p.policyname, p.cmd, p.qual);
  const fns = await client.query(`select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='confirm_booking_from_hold' order by args`);
  console.log('confirm funcs:', fns.rows);
  await client.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
