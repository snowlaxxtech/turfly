import { resolveCname, resolveTxt } from 'node:dns/promises';
import type { SupabaseClient } from '@/lib/supabase/clients';
import { getEnv } from '@/lib/env-init';
import { supabaseAdminClient } from '@/lib/supabase/admin';

export interface DomainVerificationResult {
  ok: boolean;
  status: 'verified' | 'pending';
  detail: string;
}

interface DomainRow {
  id: string;
  venue_id: string;
  domain: string;
  status: string;
  verification_token: string;
}

function normalizeDnsName(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, '');
}

function allowedCnameTargets(): Set<string> {
  const targets = new Set<string>();
  const explicit = process.env.CUSTOM_DOMAIN_CNAME_TARGET;
  if (explicit) targets.add(normalizeDnsName(explicit));
  const { env } = getEnv();
  if (env.ROOT_DOMAIN) targets.add(normalizeDnsName(`cname.${env.ROOT_DOMAIN}`));
  return targets;
}

async function readTxtRecords(name: string): Promise<string[]> {
  try {
    const records = await resolveTxt(name);
    return records.map((chunks) => chunks.join('').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

async function readCnameRecords(name: string): Promise<string[]> {
  try {
    const records = await resolveCname(name);
    return records.map(normalizeDnsName).filter(Boolean);
  } catch {
    return [];
  }
}

export async function loadManageableDomain(
  supabase: SupabaseClient,
  domainId: string,
): Promise<{ row: DomainRow } | { error: string }> {
  const { data, error } = await supabase
    .from('venue_domains')
    .select('id, venue_id, domain, status, verification_token')
    .eq('id', domainId)
    .maybeSingle();

  if (error) return { error: 'The domain could not be loaded. Try again.' };
  if (!data) return { error: 'That domain was not found for your venue.' };

  const row = data as DomainRow;
  const { data: permission, error: permissionError } = await supabase.rpc('has_venue_permission', {
    p_venue_id: row.venue_id,
    p_permission: 'manage_website',
  });
  if (permissionError) {
    return { error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (permission !== true) {
    return { error: 'Your venue role does not include website permission.' };
  }

  return { row };
}

export async function verifyVenueDomainDns(row: DomainRow): Promise<DomainVerificationResult> {
  if (row.status === 'verified') {
    return { ok: true, status: 'verified', detail: 'This domain is already verified.' };
  }

  const domain = normalizeDnsName(row.domain);
  const token = row.verification_token.trim();

  const txtRecords = await readTxtRecords(`_turfly.${domain}`);
  const txtMatched = token.length > 0 && txtRecords.some((record) => record.includes(token));
  const cnameRecords = await readCnameRecords(domain);
  const targets = allowedCnameTargets();
  const cnameMatched = cnameRecords.some((target) => targets.has(target));

  if (!txtMatched && !cnameMatched) {
    return {
      ok: false,
      status: 'pending',
      detail:
        txtRecords.length === 0 && cnameRecords.length === 0
          ? 'TXT record not found yet. DNS changes can take time to propagate.'
          : 'The DNS records do not match the instructions yet. Check the TXT value and CNAME target.',
    };
  }

  try {
    const { data, error } = await supabaseAdminClient().rpc('confirm_venue_domain_verification', {
      p_domain_id: row.id,
      p_token: row.verification_token,
    });
    if (error) {
      return {
        ok: false,
        status: 'pending',
        detail: 'DNS is correct, but the domain could not be saved yet. Try again shortly.',
      };
    }
    const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (payload?.ok === false) {
      return {
        ok: false,
        status: 'pending',
        detail: 'DNS is correct, but the domain could not be saved yet. Try again shortly.',
      };
    }
    return { ok: true, status: 'verified', detail: 'Domain verified.' };
  } catch {
    return {
      ok: false,
      status: 'pending',
      detail: 'Domain verification is not configured on the server.',
    };
  }
}

export async function verifyVenueDomainForManager(
  supabase: SupabaseClient,
  domainId: string,
): Promise<DomainVerificationResult> {
  const loaded = await loadManageableDomain(supabase, domainId);
  if ('error' in loaded) {
    return { ok: false, status: 'pending', detail: loaded.error };
  }
  return verifyVenueDomainDns(loaded.row);
}
