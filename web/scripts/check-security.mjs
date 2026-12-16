import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const webRoot = resolve(scriptDir, '..');
const repoRoot = resolve(webRoot, '..');
const srcRoot = join(webRoot, 'src');
const migrationsRoot = join(repoRoot, 'supabase', 'migrations');
const bundleFlag = process.argv.includes('--bundle');

const SERVER_ONLY_SECRETS = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_DB_URL',
  'DATABASE_URL',
  'ENCRYPTION_KEY',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_CLIENT_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'RAZORPAY_TOKEN_ENCRYPTION_KEY',
  'RAZORPAY_PARTNER_KEY_SECRET',
  'PHONEPE_PARTNER_CLIENT_SECRET',
  'PHONEPE_CLIENT_SECRET',
  'PHONEPE_WEBHOOK_PASSWORD',
  'CASHFREE_CLIENT_SECRET',
  'CASHFREE_WEBHOOK_SECRET',
  'JOB_WORKER_SECRET',
  'CRON_SECRET',
  'WORKER_SECRET',
  'OTP_HASH_SECRET',
  'RESEND_API_KEY',
  'BREVO_API_KEY',
  'MSG91_AUTH_KEY',
  'UPSTASH_REDIS_REST_TOKEN',
  'SENTRY_AUTH_TOKEN',
  'VERCEL_API_TOKEN',
  'VERCEL_OIDC_TOKEN',
  'TRUECALLER_PARTNER_KEY',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
];

const PUBLIC_SECRET_PATTERN =
  /\bNEXT_PUBLIC_[A-Z0-9_]*(?:SERVICE_ROLE|WEBHOOK_SECRET|PRIVATE_KEY|DB_URL|WORKER_SECRET|RESEND_API_KEY)\b/g;

async function walkFiles(dir, extensions) {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(fullPath, extensions)));
    } else {
      const dot = entry.name.lastIndexOf('.');
      const ext = dot >= 0 ? entry.name.slice(dot) : '';
      if (extensions.has(ext)) results.push(fullPath);
    }
  }
  return results;
}

const failures = [];

// 1 & 2 & 3. Scan web/src TypeScript/JS modules for client secret exposure and unsafe sinks.
const sourceFiles = await walkFiles(srcRoot, new Set(['.ts', '.tsx', '.js', '.jsx']));
for (const file of sourceFiles) {
  const rel = relative(repoRoot, file).replace(/\\/g, '/');
  const isTest = /\.(test|spec)\.[jt]sx?$/.test(rel);
  const content = await readFile(file, 'utf8');
  const trimmedStart = content.trimStart();
  const isClientComponent =
    trimmedStart.startsWith("'use client'") || trimmedStart.startsWith('"use client"');

  const publicMatches = content.match(PUBLIC_SECRET_PATTERN);
  if (publicMatches && !isTest) {
    failures.push(`${rel}: forbidden NEXT_PUBLIC_* secret name (${[...new Set(publicMatches)].join(', ')})`);
  }

  if (isClientComponent) {
    for (const secretKey of SERVER_ONLY_SECRETS) {
      if (content.includes(secretKey)) {
        failures.push(`${rel}: 'use client' module references server-only secret "${secretKey}"`);
      }
    }
  }

  if (!isTest) {
    const lines = content.split(/\r?\n/);
    lines.forEach((line, index) => {
      if (/\beval\s*\(|new\s+Function\s*\(/.test(line)) {
        failures.push(`${rel}:${index + 1}: dynamic code execution (eval / new Function) is forbidden`);
      }
      if (line.includes('dangerouslySetInnerHTML')) {
        const windowContext = lines.slice(Math.max(0, index - 6), index + 3).join(' ');
        const isSafeJsonLdOrStyle =
          windowContext.includes('application/ld+json') || windowContext.includes('<style');
        if (!isSafeJsonLdOrStyle) {
          failures.push(
            `${rel}:${index + 1}: dangerouslySetInnerHTML is only permitted for JSON-LD <script> or scoped <style> blocks`
          );
        }
      }
    });
  }
}

// 4. Validate Supabase migrations ordering, RLS coverage, and privilege hygiene.
if (existsSync(migrationsRoot)) {
  const migrationFiles = (await readdir(migrationsRoot))
    .filter((name) => name.endsWith('.sql'))
    .sort();

  const seenTimestamps = new Set();
  const createdTables = new Set();
  const rlsEnabledTables = new Set();

  for (const name of migrationFiles) {
    const match = /^(\d{14})_[a-z0-9_]+\.sql$/.exec(name);
    if (!match) {
      failures.push(`supabase/migrations/${name}: filename must follow YYYYMMDDNNNNNN_description.sql`);
      continue;
    }
    const ts = match[1];
    if (seenTimestamps.has(ts)) {
      failures.push(`supabase/migrations/${name}: duplicate migration timestamp ${ts}`);
    }
    seenTimestamps.add(ts);

    const sql = await readFile(join(migrationsRoot, name), 'utf8');

    // Strip SQL single-line and block comments for structural checks
    const cleanSql = sql
      .replace(/--[^\n]*/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ');

    if (/eyJhbGciOi[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/.test(sql)) {
      failures.push(`supabase/migrations/${name}: hardcoded JWT detected in SQL migration`);
    }
    if (/\bGRANT\s+ALL(?:\s+PRIVILEGES)?\s+ON\s+(?:ALL\s+TABLES|TABLE)?[\s\S]{0,80}\bTO\s+(?:anon|public)\b/i.test(cleanSql)) {
      failures.push(`supabase/migrations/${name}: dangerous GRANT ALL ... TO anon/public detected`);
    }

    const createMatches = cleanSql.matchAll(
      /\bCREATE\s+(?:UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?/gi
    );
    for (const m of createMatches) {
      createdTables.add(m[1].toLowerCase());
    }

    const rlsMatches = cleanSql.matchAll(
      /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\b/gi
    );
    for (const m of rlsMatches) {
      rlsEnabledTables.add(m[1].toLowerCase());
    }
  }

  for (const table of createdTables) {
    if (!rlsEnabledTables.has(table)) {
      failures.push(`supabase/migrations: table "public.${table}" never runs ENABLE ROW LEVEL SECURITY`);
    }
  }
}

// 4b. Verify .env.example files never ship real secret values.
for (const envExampleRel of ['.env.example', 'web/.env.example']) {
  const envPath = join(repoRoot, envExampleRel);
  if (!existsSync(envPath)) continue;
  const lines = (await readFile(envPath, 'utf8')).split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) return;
    const key = trimmed.slice(0, eq).trim();
    const rawVal = trimmed.slice(eq + 1).trim();
    const val = rawVal.replace(/^['"]|['"]$/g, '').trim();
    if (!val) return;
    if (key.startsWith('NEXT_PUBLIC_')) return;
    const isSecretKey =
      /(?:_SECRET|_TOKEN|_PASSWORD|_PRIVATE_KEY|_API_KEY|_AUTH_KEY|_ENCRYPTION_KEY|_KEY_SECRET|_CLIENT_ID|_KEY_ID|_DB_URL|DATABASE_URL)$/.test(
        key
      ) || key === 'ENCRYPTION_KEY';
    if (!isSecretKey) return;
    const isObviousPlaceholder =
      val.includes('<') && val.includes('>');
    if (!isObviousPlaceholder) {
      failures.push(
        `${envExampleRel}:${index + 1}: sensitive variable "${key}" must be blank or use <placeholder> syntax in example env files`
      );
    }
  });
}

// 5. Optional post-build client bundle audit (requires npm run build first).
if (bundleFlag) {
  const distDir = process.env.NEXT_DIST_DIR || '.next';
  const staticDir = join(webRoot, distDir, 'static');
  if (!existsSync(staticDir)) {
    failures.push(`web/${distDir}/static not found: run npm run build before running --bundle security check`);
  } else {
    const bundleFiles = await walkFiles(staticDir, new Set(['.js', '.mjs', '.css']));
    const sentinelTokens = Object.entries(process.env)
      .filter(([k, v]) => k && v && String(v).startsWith('CI_SENTINEL_SECRET_'))
      .map(([k, v]) => ({ key: k, value: String(v) }));

    for (const file of bundleFiles) {
      const rel = relative(repoRoot, file).replace(/\\/g, '/');
      const chunk = await readFile(file, 'utf8');
      for (const secretKey of SERVER_ONLY_SECRETS) {
        if (chunk.includes(secretKey)) {
          failures.push(`${rel}: client build chunk contains server secret identifier "${secretKey}"`);
        }
      }
      for (const sentinel of sentinelTokens) {
        if (chunk.includes(sentinel.value)) {
          failures.push(`${rel}: client build chunk leaked server env value from "${sentinel.key}"`);
        }
      }
    }
  }
}

if (failures.length > 0) {
  console.error('Security invariant check failed:');
  for (const issue of failures) {
    console.error(` - ${issue}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    bundleFlag
      ? 'security check passed (source, migrations, and .next/static client bundle)'
      : 'security check passed (source and Supabase migrations)'
  );
}
