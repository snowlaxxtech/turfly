const { Client } = require('pg');
async function main() {
  const c = new Client({ connectionString: process.env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  await c.query('begin');
  const a = '99999999-9999-4999-8999-999999999999';
  const b = '88888888-8888-4888-8888-888888888888';
  await c.query(`insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
    values ($1,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','rls-a@turfly.local',crypt('x',gen_salt('bf')),now(),'{}','{}'),
           ($2,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','rls-b@turfly.local',crypt('x',gen_salt('bf')),now(),'{}','{}')`, [a, b]);
  await c.query(`insert into public.venues (owner_user_id, name, slug, status, locality, city, state, address, starting_price_paise, public_phone, cover_image)
    values ($1,'RLS Draft B','rls-draft-b','draft','Adyar','Chennai','TN','1 Road',80000,'+91 9000000000','https://example.com/x.jpg')`, [b]);
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: a, role: 'authenticated' })]);
  await c.query('set local role authenticated');
  const who = await c.query(`select current_user, auth.uid() as uid, auth.role() as role, venue_is_public('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') as other_pub`);
  console.log('who', who.rows[0]);
  const direct = await c.query(`select count(*)::int as n from public.venues where slug='rls-draft-b'`);
  console.log('direct count', direct.rows[0]);
  const pub = await c.query(`select venue_is_public(id) as pub, has_venue_membership(id, auth.uid()) as member, status, owner_user_id from public.venues where slug='rls-draft-b'`);
  console.log('policy inputs', pub.rows[0]);
  await c.query('rollback');
  await c.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
