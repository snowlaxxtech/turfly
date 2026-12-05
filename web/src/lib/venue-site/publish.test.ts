import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@/lib/supabase/clients';
import {
  VenueSitePublishError,
  friendlyVenueSitePublishError,
  listVenueSiteVersions,
  publishLatestVenueSiteDraft,
  publishVenueSiteVersion,
  restoreVenueSiteVersion,
  revertVenueSiteVersion,
  saveVenueSiteDraft,
} from './publish';

const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_VENUE_ID = '22222222-2222-4222-8222-222222222222';
const DRAFT_ID = '33333333-3333-4333-8333-333333333333';
const SECOND_DRAFT_ID = '44444444-4444-4444-8444-444444444444';
const PUBLISHED_ID = '55555555-5555-4555-8555-555555555555';

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

function fakeClient(options: {
  rows?: unknown[];
  rpc?: (fn: string, args: Record<string, unknown>) => unknown;
  rpcError?: string;
} = {}): { client: SupabaseClient; calls: RpcCall[] } {
  const rows = options.rows ?? [];
  const calls: RpcCall[] = [];
  const builder = {
    select: () => builder,
    eq: () => builder,
    order: async () => ({ data: rows, error: null }),
  };

  const client = {
    from: (table: string) => {
      if (table !== 'venue_branding_versions') throw new Error(`unexpected table ${table}`);
      return builder;
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return {
        data: options.rpc ? options.rpc(fn, args) : { ok: true },
        error: options.rpcError ? { message: options.rpcError } : null,
      };
    },
  };

  return { client: client as unknown as SupabaseClient, calls };
}

describe('venue site versions', () => {
  it('maps only valid version rows and normalises their config', async () => {
    const { client } = fakeClient({
      rows: [
        {
          id: DRAFT_ID,
          version: 2,
          status: 'draft',
          config: { sections: [{ key: 'gallery', enabled: false }] },
          created_at: '2026-11-12T10:00:00.000Z',
          published_at: null,
        },
        { id: 'not-a-uuid', version: 'two', status: 'draft', config: {} },
      ],
    });

    const versions = await listVenueSiteVersions(VENUE_ID, client);

    expect(versions).toHaveLength(1);
    expect(versions[0].venueId).toBe(VENUE_ID);
    expect(versions[0].version).toBe(2);
    expect(versions[0].config.canonical.sectionToggles.gallery).toBe(false);
    expect(versions[0].config.sections.find((section) => section.key === 'gallery')?.enabled).toBe(false);
  });

  it('normalises before saving a draft and never trusts the client payload', async () => {
    const { client, calls } = fakeClient({
      rpc: () => ({ id: DRAFT_ID, version: 3, status: 'draft' }),
    });

    const draft = await saveVenueSiteDraft({
      venueId: VENUE_ID,
      config: { theme: 'not-a-theme', sections: { availability: false, contact: false } },
      client,
      revalidate: false,
    });

    expect(draft).toEqual({ id: DRAFT_ID, version: 3, status: 'draft' });
    expect(calls.map((call) => call.fn)).toEqual(['save_branding_draft']);
    const saved = calls[0].args.p_config as {
      templateId: string;
      sectionToggles: Record<string, boolean>;
      sections: Record<string, boolean>;
      sectionOrder: string[];
    };
    expect(saved.templateId).toBe('fresh-pitch');
    expect(saved.sectionToggles['live-availability']).toBe(true);
    expect(saved.sectionToggles.contact).toBe(true);
    expect(saved.sections.availability).toBe(true);
    expect(saved.sections.contact).toBe(true);
    expect(saved.sectionOrder).toContain('live-availability');
    expect(saved.sectionOrder).toContain('contact');
  });

  it('copies a historical version into a new draft', async () => {
    const { client, calls } = fakeClient({
      rows: [
        {
          id: PUBLISHED_ID,
          version: 1,
          status: 'published',
          config: { theme: 'clean-court', accent: '#a84b2f' },
          created_at: '2026-11-01T10:00:00.000Z',
          published_at: '2026-11-02T10:00:00.000Z',
        },
      ],
      rpc: () => ({ id: DRAFT_ID, version: 2, status: 'draft' }),
    });

    const restored = await restoreVenueSiteVersion({
      venueId: VENUE_ID,
      versionId: PUBLISHED_ID,
      client,
      revalidate: false,
    });

    expect(restored.restoredFrom.id).toBe(PUBLISHED_ID);
    expect(restored.draft).toEqual({ id: DRAFT_ID, version: 2, status: 'draft' });
    expect(calls.map((call) => call.fn)).toEqual(['save_branding_draft']);
    expect(calls[0].args.p_config).toMatchObject({ templateId: 'minimal-clean' });
  });

  it('reverts by restoring then publishing the new draft', async () => {
    const { client, calls } = fakeClient({
      rows: [
        {
          id: PUBLISHED_ID,
          version: 1,
          status: 'published',
          config: { theme: 'clean-court' },
          created_at: '2026-11-01T10:00:00.000Z',
          published_at: '2026-11-02T10:00:00.000Z',
        },
      ],
      rpc: (fn) =>
        fn === 'save_branding_draft'
          ? { id: DRAFT_ID, version: 2, status: 'draft' }
          : { ok: true, version_id: DRAFT_ID },
    });

    const reverted = await revertVenueSiteVersion({
      venueId: VENUE_ID,
      versionId: PUBLISHED_ID,
      client,
      revalidate: false,
    });

    expect(reverted.published.versionId).toBe(DRAFT_ID);
    expect(calls.map((call) => call.fn)).toEqual(['save_branding_draft', 'publish_branding']);
    expect(calls[1].args).toMatchObject({ p_venue_id: VENUE_ID, p_version_id: DRAFT_ID });
  });

  it('publishes the latest draft only', async () => {
    const { client, calls } = fakeClient({
      rows: [
        {
          id: SECOND_DRAFT_ID,
          version: 4,
          status: 'draft',
          config: {},
          created_at: '2026-11-12T12:00:00.000Z',
        },
        {
          id: DRAFT_ID,
          version: 3,
          status: 'draft',
          config: {},
          created_at: '2026-11-12T11:00:00.000Z',
        },
      ],
    });

    const published = await publishLatestVenueSiteDraft({
      venueId: VENUE_ID,
      client,
      revalidate: false,
    });

    expect(published.versionId).toBe(SECOND_DRAFT_ID);
    expect(calls.map((call) => call.fn)).toEqual(['publish_branding']);
  });

  it('refuses a version that belongs to another venue', async () => {
    const { client } = fakeClient({ rows: [] });

    await expect(
      restoreVenueSiteVersion({
        venueId: OTHER_VENUE_ID,
        versionId: PUBLISHED_ID,
        client,
        revalidate: false,
      })
    ).rejects.toMatchObject({ code: 'version_not_found' });
  });

  it('maps RPC failures to typed errors and friendly copy', async () => {
    const { client } = fakeClient({ rpcError: 'phone_verification_required' });

    await expect(
      publishVenueSiteVersion({ venueId: VENUE_ID, versionId: DRAFT_ID, client, revalidate: false })
    ).rejects.toMatchObject({ code: 'phone_verification_required' });

    expect(
      friendlyVenueSitePublishError(new VenueSitePublishError('phone_verification_required', 'raw'))
    ).toBe('Verify your mobile before publishing website changes.');
    expect(friendlyVenueSitePublishError(new VenueSitePublishError('not_authorized', 'raw'))).toBe(
      'You do not have permission to change this venue website.'
    );
    expect(friendlyVenueSitePublishError(new Error('unexpected'))).toBe(
      'The website change could not be saved. Please try again.'
    );
  });

  it('rejects malformed identifiers before touching the database', async () => {
    const { client, calls } = fakeClient();

    await expect(
      saveVenueSiteDraft({ venueId: 'not-a-uuid', config: {}, client, revalidate: false })
    ).rejects.toMatchObject({ code: 'invalid_id' });
    expect(calls).toHaveLength(0);
  });
});
