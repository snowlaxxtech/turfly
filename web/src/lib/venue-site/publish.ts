/**
 * Venue-site versioning, publish and revert helpers.
 *
 * Storage contract in this branch:
 *   - `public.venue_branding_versions` is the existing version table.
 *   - `public.save_branding_draft(p_venue_id, p_config)` inserts a new draft.
 *   - `public.publish_branding(p_venue_id, p_version_id)` publishes a version
 *     and supersedes the previous published row.
 *   - Both RPCs re-check venue membership server-side and `publish_branding`
 *     also enforces the owner's verified mobile. Never replace them with a
 *     table write from the browser.
 *
 * `phase2/schema` may later introduce `website_configs` +
 * `website_config_versions`. If it does, change only the `SITE_RPC` constants
 * and the read helper in this file; callers and the renderer stay unchanged.
 *
 * Revert is intentionally forward-only: copying an old version into a new
 * draft and publishing that draft. There is no destructive rollback, no
 * rewriting of applied history and no cross-venue write.
 */

import { revalidatePath } from 'next/cache';
import {
  supabaseServerActionClient,
  supabaseServerReadClient,
  type SupabaseClient,
} from '@/lib/supabase/clients';
import {
  normalizeVenueSiteConfig,
  toPersistedVenueSiteConfig,
  type VenueSiteConfig,
} from './contracts';

export const SITE_RPC = {
  saveDraft: 'save_branding_draft',
  publish: 'publish_branding',
} as const;

export type VenueSiteVersionStatus = 'draft' | 'published' | 'superseded';

export interface VenueSiteVersionRecord {
  id: string;
  venueId: string;
  version: number;
  status: VenueSiteVersionStatus;
  /** Normalised view used by the renderer. */
  config: VenueSiteConfig;
  /** Original JSONB, used by revert/restore so no editor-only field is lost. */
  rawConfig: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  publishedAt: string | null;
}

export interface VenueSiteVersionSummary {
  id: string;
  version: number;
  status: VenueSiteVersionStatus;
  createdAt: string;
  publishedAt: string | null;
}

export interface VenueSiteDraftResult {
  id: string;
  version: number;
  status: 'draft';
}

export type VenueSitePublishErrorCode =
  | 'invalid_id'
  | 'load_failed'
  | 'save_failed'
  | 'publish_failed'
  | 'version_not_found'
  | 'not_authenticated'
  | 'not_authorized'
  | 'phone_verification_required';

export class VenueSitePublishError extends Error {
  readonly code: VenueSitePublishErrorCode;

  constructor(code: VenueSitePublishErrorCode, message: string) {
    super(message);
    this.name = 'VenueSitePublishError';
    this.code = code;
  }
}

interface VersionRow {
  id?: unknown;
  version?: unknown;
  status?: unknown;
  config?: unknown;
  created_by?: unknown;
  created_at?: unknown;
  published_at?: unknown;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertUuid(value: string, label: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new VenueSitePublishError('invalid_id', `Invalid ${label}.`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rawConfig(value: unknown): Record<string, unknown> {
  if (isRecord(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 20_000) return {};
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parseStatus(value: unknown): VenueSiteVersionStatus {
  return value === 'published' || value === 'superseded' ? value : 'draft';
}

function parseDate(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function mapVersionRow(row: VersionRow): VenueSiteVersionRecord | null {
  if (typeof row.id !== 'string' || typeof row.version !== 'number' || !Number.isFinite(row.version)) {
    return null;
  }
  const config = rawConfig(row.config);
  return {
    id: row.id,
    venueId: '',
    version: row.version,
    status: parseStatus(row.status),
    config: normalizeVenueSiteConfig(config),
    rawConfig: config,
    createdBy: typeof row.created_by === 'string' ? row.created_by : null,
    createdAt: parseDate(row.created_at) ?? new Date(0).toISOString(),
    publishedAt: parseDate(row.published_at),
  };
}

function dbError(message: string, fallback: VenueSitePublishErrorCode): VenueSitePublishError {
  if (message.includes('not_authenticated')) {
    return new VenueSitePublishError('not_authenticated', message);
  }
  if (message.includes('not_authorized')) {
    return new VenueSitePublishError('not_authorized', message);
  }
  if (message.includes('phone_verification_required')) {
    return new VenueSitePublishError('phone_verification_required', message);
  }
  if (message.includes('version_not_found')) {
    return new VenueSitePublishError('version_not_found', message);
  }
  return new VenueSitePublishError(fallback, message);
}

function revalidateVenueSite(venueId: string, slug?: string): void {
  try {
    revalidatePath(`/owner/venues/${venueId}/website`);
    revalidatePath(`/owner/venues/${venueId}/website/preview`);
    if (slug) revalidatePath(`/t/${slug}`);
  } catch {
    // revalidatePath only works inside a request (Server Action/Route
    // Handler). Unit tests and maintenance scripts call these helpers
    // directly, so a missing request store is not an error.
  }
}

export async function listVenueSiteVersions(
  venueId: string,
  client?: SupabaseClient
): Promise<VenueSiteVersionRecord[]> {
  assertUuid(venueId, 'venue id');
  const supabase = client ?? (await supabaseServerReadClient());
  const { data, error } = await supabase
    .from('venue_branding_versions')
    .select('id, version, status, config, created_by, created_at, published_at')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new VenueSitePublishError('load_failed', error.message);
  }

  const rows = Array.isArray(data) ? (data as VersionRow[]) : [];
  return rows
    .map(mapVersionRow)
    .filter((row): row is VenueSiteVersionRecord => row !== null)
    .map((row) => ({ ...row, venueId }));
}

export async function getLatestVenueSiteDraft(
  venueId: string,
  client?: SupabaseClient
): Promise<VenueSiteVersionRecord | null> {
  const versions = await listVenueSiteVersions(venueId, client);
  return versions.find((version) => version.status === 'draft') ?? null;
}

export async function getPublishedVenueSiteVersion(
  venueId: string,
  client?: SupabaseClient
): Promise<VenueSiteVersionRecord | null> {
  const versions = await listVenueSiteVersions(venueId, client);
  return versions.find((version) => version.status === 'published') ?? null;
}

export function toVenueSiteVersionSummary(version: VenueSiteVersionRecord): VenueSiteVersionSummary {
  return {
    id: version.id,
    version: version.version,
    status: version.status,
    createdAt: version.createdAt,
    publishedAt: version.publishedAt,
  };
}

export interface SaveVenueSiteDraftInput {
  venueId: string;
  config: unknown;
  slug?: string;
  client?: SupabaseClient;
  revalidate?: boolean;
}

export async function saveVenueSiteDraft(input: SaveVenueSiteDraftInput): Promise<VenueSiteDraftResult> {
  assertUuid(input.venueId, 'venue id');
  const config = normalizeVenueSiteConfig(input.config);
  const supabase = input.client ?? (await supabaseServerActionClient());

  const { data, error } = await supabase.rpc(SITE_RPC.saveDraft, {
    p_venue_id: input.venueId,
    p_config: toPersistedVenueSiteConfig(config),
  });

  if (error) {
    throw dbError(error.message, 'save_failed');
  }

  const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  const id = typeof payload?.id === 'string' ? payload.id : null;
  const version = typeof payload?.version === 'number' ? payload.version : Number(payload?.version);

  if (!id || !Number.isFinite(version)) {
    throw new VenueSitePublishError('save_failed', 'Draft saved without a version identifier.');
  }

  if (input.revalidate !== false) revalidateVenueSite(input.venueId, input.slug);
  return { id, version, status: 'draft' };
}

export interface PublishVenueSiteVersionInput {
  venueId: string;
  versionId: string;
  slug?: string;
  client?: SupabaseClient;
  revalidate?: boolean;
}

export async function publishVenueSiteVersion(
  input: PublishVenueSiteVersionInput
): Promise<{ ok: true; versionId: string }> {
  assertUuid(input.venueId, 'venue id');
  assertUuid(input.versionId, 'version id');
  const supabase = input.client ?? (await supabaseServerActionClient());

  const { error } = await supabase.rpc(SITE_RPC.publish, {
    p_venue_id: input.venueId,
    p_version_id: input.versionId,
  });

  if (error) {
    throw dbError(error.message, 'publish_failed');
  }

  if (input.revalidate !== false) revalidateVenueSite(input.venueId, input.slug);
  return { ok: true, versionId: input.versionId };
}

export async function publishLatestVenueSiteDraft(input: {
  venueId: string;
  slug?: string;
  client?: SupabaseClient;
  revalidate?: boolean;
}): Promise<{ ok: true; versionId: string; version: number }> {
  const draft = await getLatestVenueSiteDraft(input.venueId, input.client);
  if (!draft) {
    throw new VenueSitePublishError('version_not_found', 'Save a draft before publishing.');
  }
  await publishVenueSiteVersion({
    venueId: input.venueId,
    versionId: draft.id,
    slug: input.slug,
    client: input.client,
    revalidate: input.revalidate,
  });
  return { ok: true, versionId: draft.id, version: draft.version };
}

export interface RestoreVenueSiteVersionInput {
  venueId: string;
  versionId: string;
  slug?: string;
  client?: SupabaseClient;
  revalidate?: boolean;
}

/**
 * Copy a historical version into a new draft. The live published version is
 * untouched until the new draft is published.
 */
export async function restoreVenueSiteVersion(input: RestoreVenueSiteVersionInput): Promise<{
  restoredFrom: VenueSiteVersionRecord;
  draft: VenueSiteDraftResult;
}> {
  assertUuid(input.venueId, 'venue id');
  assertUuid(input.versionId, 'version id');
  const versions = await listVenueSiteVersions(input.venueId, input.client);
  const restoredFrom = versions.find((version) => version.id === input.versionId);

  if (!restoredFrom) {
    throw new VenueSitePublishError('version_not_found', 'That version does not belong to this venue.');
  }

  const draft = await saveVenueSiteDraft({
    venueId: input.venueId,
    config: restoredFrom.rawConfig,
    slug: input.slug,
    client: input.client,
    revalidate: input.revalidate,
  });

  return { restoredFrom, draft };
}

/** Copy a historical version into a new draft and publish it immediately. */
export async function revertVenueSiteVersion(input: RestoreVenueSiteVersionInput): Promise<{
  restoredFrom: VenueSiteVersionRecord;
  draft: VenueSiteDraftResult;
  published: { ok: true; versionId: string };
}> {
  const restored = await restoreVenueSiteVersion(input);
  const published = await publishVenueSiteVersion({
    venueId: input.venueId,
    versionId: restored.draft.id,
    slug: input.slug,
    client: input.client,
    revalidate: input.revalidate,
  });

  return { ...restored, published };
}

export function friendlyVenueSitePublishError(error: unknown): string {
  const code = error instanceof VenueSitePublishError ? error.code : null;
  const message = error instanceof Error ? error.message : '';

  if (code === 'phone_verification_required' || message.includes('phone_verification_required')) {
    return 'Verify your mobile before publishing website changes.';
  }
  if (code === 'not_authorized' || message.includes('not_authorized')) {
    return 'You do not have permission to change this venue website.';
  }
  if (code === 'not_authenticated' || message.includes('not_authenticated')) {
    return 'Sign in again before publishing website changes.';
  }
  if (code === 'version_not_found' || message.includes('version_not_found')) {
    return 'That website version was not found for this venue.';
  }
  if (code === 'invalid_id') {
    return message || 'Invalid website version.';
  }
  return 'The website change could not be saved. Please try again.';
}
