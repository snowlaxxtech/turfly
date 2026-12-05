/**
 * Applies forward-only SQL migrations over a direct Postgres connection.
 * Prefer the Supabase CLI (`supabase db push`) in normal workflows. This script
 * is for environments without the CLI; it never stores credentials.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_DB_URL='postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres'
 *   npm run db:migrate
 */
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const migrationsDir = path.resolve(__dirname, '..', '..', 'supabase', 'migrations');

function readEnvFileVar(filePath, keyName) {
  if (!fs.existsSync(filePath)) return '';
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const s = raw.trim();
    if (!s || s.startsWith('#')) continue;
    const eq = s.indexOf('=');
    if (eq <= 0) continue;
    if (s.slice(0, eq).trim() === keyName) {
      return s.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

const webDir = path.resolve(__dirname, '..');
const connectionString =
  process.env.SUPABASE_DB_URL ||
  readEnvFileVar(path.join(webDir, '.env.local'), 'SUPABASE_DB_URL') ||
  readEnvFileVar(path.join(webDir, '.env'), 'SUPABASE_DB_URL');

if (
  !connectionString ||
  connectionString.includes('[YOUR-DATABASE-PASSWORD]') ||
  connectionString.includes('<password>')
) {
  console.error(
    'SUPABASE_DB_URL is missing or still contains a password placeholder. Set your real URL-encoded DB password in gitignored web/.env (never commit it).'
  );
  process.exit(1);
}

async function main() {
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 20000,
  });
  await client.connect();
  const version = await client.query('select current_database() as db, current_user as usr');
  console.log(`Connected to ${version.rows[0].db} as ${version.rows[0].usr}`);

  await client.query(
    'create table if not exists public._turfly_migrations (name text primary key, applied_at timestamptz not null default now())'
  );
  const baseline = await client.query("select to_regclass('public.venues') as venues");
  if (baseline.rows[0].venues) {
    await client.query(
      "insert into public._turfly_migrations(name) values ('20250101000000_initial_schema.sql') on conflict do nothing"
    );
  }
  const applied = new Set(
    (await client.query('select name from public._turfly_migrations')).rows.map((r) => r.name)
  );

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Skipping ${file} (already applied)`);
      continue;
    }
    const full = path.join(migrationsDir, file);
    let sql = fs.readFileSync(full, 'utf8');

    // ALTER TYPE ... ADD VALUE cannot be used in the same transaction that later
    // uses the value; run it as its own standalone statement first.
    const enumAdds = [];
    sql = sql.replace(/^\s*ALTER\s+TYPE[^;]*ADD\s+VALUE[^;]*;\s*$/gim, (stmt) => {
      enumAdds.push(stmt.trim());
      return '';
    });
    for (const stmt of enumAdds) {
      await client.query(stmt);
    }

    console.log(`Applying ${file} ...`);
    await client.query(sql);
    await client.query('insert into public._turfly_migrations(name) values ($1) on conflict do nothing', [file]);
    console.log(`  ok`);
  }

  await client.query("notify pgrst, 'reload schema'");
  await client.end();
  console.log('All migrations applied.');
}

main().catch(async (err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
