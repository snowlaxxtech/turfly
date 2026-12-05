# Cache invalidation failure

## Symptoms

- An owner changes branding, sports, hours or website content and the public page still shows the old version.
- A suspended venue remains accessible from cache.
- A price change does not appear.
- Some hosts show the new version and others show the old version.
- Cache hit rate is high but data is stale.

## Likely causes

- Missing tag invalidation after a write.
- Wrong cache tag family.
- CDN cache not purged.
- Multiple cache layers with different TTLs.
- Cache key omits the venue.
- Service worker serving an old shell.
- A write path bypassed the server action.
- Revalidation failed or was swallowed.

## Investigate

1. Identify the venue, entity, write time and request ID.
2. Confirm the database has the new value.
3. Check the Next cache tag and revalidation call.
4. Check the CDN or Vercel cache headers.
5. Check the service worker cache version.
6. Check whether the page is static, dynamic or cached by a provider.
7. Compare a signed-out request with an authenticated preview.
8. Check logs for revalidation errors.

## Safe recovery

1. Revalidate the specific venue tags, not the whole site.
2. Purge the specific CDN path or tag if the provider supports it.
3. If a global purge is required, treat it as an incident and record why.
4. If the service worker is stale, publish a new cache version and prompt a reload.
5. If a write path bypassed the server action, fix the write path. Do not rely on TTL.
6. If a suspended venue is still public, disable it at the database and purge its tags immediately.

## Verify

- The public page shows the new value on the main domain.
- The venue host shows the same value.
- A second request after the TTL still shows the new value.
- Suspended or archived content is gone from public caches.
- No private data is present in the cache response.
- Cache isolation test passes for two venues.

## Escalate

- Platform owner.
- Frontend or caching owner.
- Hosting support if the CDN purge is unavailable.
- Security owner if private data was cached.
