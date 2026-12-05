#!/usr/bin/env node
/**
 * One-time platform owner bootstrap.
 *
 * Usage:
 *   npm run bootstrap:admin -- owner@example.com
 *
 * Requires server-only NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Never run this from a browser, never expose the service-role key, and never
 * commit .env files. The account is created with a confirmed email but no
 * password; use the normal password-reset flow to sign in.
 */
const email = (process.argv[2] || '').trim().toLowerCase();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_SECRET;

if (!email || !email.includes('@')) {
  console.error('Usage: npm run bootstrap:admin -- owner@example.com');
  process.exit(1);
}
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the server environment first.');
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
};

async function request(path, init = {}) {
  const response = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body };
}

async function main() {
  const list = await request('/auth/v1/admin/users?page=1&per_page=1000');
  if (list.status >= 400) {
    console.error(`Could not list auth users (${list.status}). Check the service-role key.`);
    process.exit(1);
  }
  const users = Array.isArray(list.body?.users) ? list.body.users : [];
  let user = users.find((item) => String(item.email || '').toLowerCase() === email);
  if (!user) {
    const created = await request('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email, email_confirm: true, user_metadata: { full_name: 'Platform owner' } }),
    });
    if (created.status >= 400) {
      console.error(`Could not create the auth user (${created.status}).`);
      process.exit(1);
    }
    user = created.body?.user || created.body;
    console.log('Created auth user.');
  } else {
    console.log('Auth user already exists.');
  }
  if (!user?.id) {
    console.error('No user id returned.');
    process.exit(1);
  }

  await request(`/auth/v1/admin/users/${user.id}`, {
    method: 'PUT',
    body: JSON.stringify({ email_confirm: true }),
  });

  const role = await request('/rest/v1/platform_roles?on_conflict=user_id,role', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify([{ user_id: user.id, role: 'platform_admin', granted_by: user.id }]),
  });
  if (role.status >= 400) {
    console.error(`Could not assign platform_admin (${role.status}). Apply migrations first.`);
    process.exit(1);
  }

  const profile = await request('/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify([{ id: user.id, full_name: 'Platform owner' }]),
  });
  if (profile.status >= 400) console.warn(`Profile upsert returned ${profile.status}; the auth user and role are still usable.`);

  console.log('Platform owner role assigned.');
  console.log('Sign in at /owner/login, reset the password if needed, then enrol TOTP at /platform-admin/security.');
}

main().catch((error) => {
  console.error('Bootstrap failed:', error.message);
  process.exit(1);
});
