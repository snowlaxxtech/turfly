# Turfly realtime and caching

Date: 2026-11-03
Status: current foundation plus target design. No private booking broadcast channel or tenant cache tag implementation exists today.

## 1. Principles

1. Postgres is authoritative. Realtime and cache are delivery tools.
2. Private data never enters a shared cache.
3. Cached availability is never proof of availability.
4. A cache key that omits the tenant is a bug for tenant data.
5. Realtime payloads contain the minimum identifiers needed to refresh a view.
6. A dropped connection must degrade to polling, not to a blank or stale screen that looks live.

## 2. Current state

### 2.1 Realtime

- Owner notifications subscribe through Supabase Realtime `postgres_changes` on the `notifications` table.
- RLS filters rows by recipient and venue.
- `NotificationBell` polls every 45 seconds as a fallback.
- Connection state is shown as connecting, live, reconnecting or offline.
- Booking calendar and booking lists do not receive booking events in realtime. The uncommitted worker and notification changes do not yet add a private booking broadcast channel.

### 2.2 Caching

- `/api/slots` returns `Cache-Control: public, max-age=20, stale-while-revalidate=30`.
- `revalidatePath` is used after owner and admin mutations.
- Public venue data is read from safe views and per-request queries.
- No Next cache tags, Redis cache or tenant-scoped invalidation is wired to public reads.
- The uncommitted tree adds a tenant-scoped Redis cache helper and an async Upstash limiter, but no credentials or caller migration exists.

### 2.3 PWA

- One global manifest and one service worker.
- Public assets cached with a versioned cache.
- Private routes and mutations bypass the service worker.
- Offline page is honest and does not claim a booking succeeded.

## 3. Target realtime

### 3.1 Channels

| Channel | Subscriber | Payload |
|---|---|---|
| `venue:{venue_id}:bookings` | Owner, manager, permitted staff | Event ID, booking ID, court ID, start and end, status, version |
| `venue:{venue_id}:operations` | Owner, manager | Check-in, collection, closing and queue state |
| `platform:incidents` | Platform operations roles | Incident ID, severity, service, affected venue count |
| `user:{user_id}:notifications` | Signed-in user | Notification ID only, then the client fetches the row |

Channel names are server generated. A client cannot choose an arbitrary channel.

### 3.2 Authorization

Options, in order of preference:

1. Supabase Realtime private channel with RLS-backed authorization and a server-issued token.
2. A server route that checks membership and returns a short-lived subscription token.
3. A database broadcast trigger that writes only to a server-authorized topic.

Do not rely on a client-supplied `venue_id` alone. Do not use a public channel for private data.

### 3.3 Event flow

1. Booking transaction commits the booking, events and outbox row.
2. Worker or database trigger publishes a minimal event.
3. Owner client receives the event, ignores duplicates by event ID and refetches the affected range.
4. Dashboard metrics refresh from the server, not from the event payload.
5. Notification delivery is queued separately.
6. If Realtime is unavailable, polling continues.

### 3.4 Event envelope

```json
{
  "v": 1,
  "event_id": "evt_example",
  "venue_id": "venue_example",
  "type": "booking.confirmed",
  "booking_id": "booking_example",
  "resource_id": "court_example",
  "starts_at": "2026-11-03T10:00:00Z",
  "ends_at": "2026-11-03T11:00:00Z",
  "status": "confirmed",
  "version": 4
}
```

Forbidden: customer name, phone, email, payment amount, provider reference, notes, staff data, KYC, tokens.

### 3.5 Reconnect and duplicate handling

- Track the last seen event ID and booking version.
- Refetch on reconnect rather than replaying a long event history.
- Ignore an event with a version lower than or equal to the current row version.
- Show a stale badge if the last successful refresh is older than the threshold.
- Keep polling at a slower interval even when Realtime is live.

### 3.6 Booking calendar behavior

- New confirmed booking: toast plus calendar lane update.
- Cancellation: remove or mark the slot and update metrics.
- Reschedule: update both old and new ranges.
- Check-in: update the booking drawer only.
- No full page reload.
- An optimistic update is allowed only after the server confirms the mutation.

## 4. Target caching

### 4.1 Cache layers

| Layer | Use | TTL | Invalidation |
|---|---|---|---|
| Browser HTTP cache | Public immutable assets | long, hashed | content hash |
| CDN or Vercel cache | Public venue HTML and metadata | short | tag or path revalidation |
| Next data cache | Public venue profile, branding, sports, amenities, policies, gallery metadata, website config | minutes | `revalidateTag` |
| Upstash Redis | Cross-instance rate limits, idempotency, short-lived public fragments | seconds to minutes | versioned keys |
| Postgres | Authoritative reads | none | transaction |

Redis is not a permanent data store. Never use it for bookings, payments, audit or customer records.

### 4.2 Cache tags

Use one tag family per venue:

- `venue:{venue_id}:profile`
- `venue:{venue_id}:branding`
- `venue:{venue_id}:sports`
- `venue:{venue_id}:policies`
- `venue:{venue_id}:website`
- `venue:{venue_id}:gallery`
- `venue:{venue_id}:availability`

Invalidation rules:

| Write | Tags to invalidate |
|---|---|
| Venue name, description, contact | profile |
| Theme, logo, accent | branding, website |
| Courts or sports | sports, availability, website |
| Hours, special hours, closures | availability |
| Price rules or promotions | availability, profile |
| Gallery or media order | gallery, website |
| Website draft publish | website |
| Venue suspension or approval | all venue tags |
| Subscription entitlement change | all venue tags |

Only the affected venue is invalidated. A global flush is an incident action, not a normal write path.

### 4.3 Never cached in shared layers

- Customer identity, phone, email or booking history.
- Owner or staff personal data.
- Payment records, provider references or amounts.
- Admin data or audit logs.
- Auth responses, cookies or tokens.
- Private analytics or incident details.
- Draft venue content unless the cache key includes the authenticated preview scope.

### 4.4 Redis keys

Pattern:

```text
turfly:{namespace}:v1:t:{tenant_id}:v:{venue_id}:{key}
```

Rules:

- `namespace` is allowlisted.
- A tenant or venue scope is mandatory for tenant data.
- Values expire.
- Keys never contain a phone, email, token or customer name. Hash if an opaque identifier is needed.
- A Redis outage must not break booking correctness. Cache reads fall back to Postgres. Rate limits use a bounded local fallback and emit a warning.
- Idempotency keys are written before the external call and checked on retry.

### 4.5 Availability cache

- Short TTL only.
- Include court, date, duration and venue version.
- A cached `available` slot is a hint.
- The hold and confirm RPCs recheck everything.
- A cached `booked` slot may be refreshed aggressively because a false busy state is safer than a false available state, but it still must expire.

### 4.6 PWA caching

Target:

- Manifest is generated per host from the resolved venue.
- `start_url` is the venue home.
- `scope` is the venue origin and public path only.
- Icons use the venue brand when available, otherwise Turfly.
- Service worker cache name includes a venue or build version.
- Only public assets and the offline shell are cached.
- Owner, admin, auth, booking and payment routes are never cached.
- A service worker update must not strand a user on an old build.
- Offline mode never claims a booking succeeded.

## 5. Performance

### 5.1 Player pages

- Server render the venue profile.
- Optimize hero and gallery images with responsive sizes.
- Lazy load below the fold.
- Keep the owner dashboard bundle out of public routes.
- Minimize third-party scripts.
- Use skeletons and reserve layout space to avoid shift.
- Measure LCP, INP and CLS on a mid-range mobile device over throttled 4G.

Targets: LCP at or below 2.5 seconds, INP at or below 200 ms, CLS at or below 0.1. These are targets, not current measured results.

### 5.2 Owner pages

- Calendar first, analytics later.
- Date-bounded indexed queries.
- Server-side pagination.
- Debounced search.
- Realtime updates without full reload.
- A stale data indicator when the last refresh is old.
- No blocking report query on the calendar route.

### 5.3 Platform admin

- Paginated tables.
- Saved filters.
- Lazy charts.
- Queue and incident summaries only when the route needs them.
- No unbounded row scans.

## 6. Failure handling

| Failure | Behaviour |
|---|---|
| Realtime disconnected | Polling fallback, stale badge, reconnect |
| Duplicate event | Ignore by event ID and version |
| Redis unavailable | Read through to Postgres, warn, metrics alert |
| CDN stale after owner edit | Tag invalidation plus short TTL; add cache version |
| Cache stampede | Single-flight or short lock for expensive reads |
| Service worker old version | Skip waiting only after a safe reload prompt |
| Cache contains private data | Treat as an incident, purge, audit the key and fix the caller |

## 7. Test plan

1. Venue A cannot read a cache entry for venue B.
2. Branding edit invalidates only that venue.
3. Sports edit invalidates availability and website.
4. Suspension invalidates every public tag.
5. Cached availability cannot create an overlapping booking.
6. Realtime subscription for venue B is denied to venue A.
7. Duplicate broadcast does not duplicate a calendar row.
8. Reconnect refetches the current range.
9. Polling fallback works when Realtime is blocked.
10. Service worker never caches `/owner`, `/platform-admin`, `/api` or payment routes.
11. Per-venue manifest has the correct start URL and scope.
12. Redis outage does not break booking confirmation.

## 8. Open decisions

- Whether Realtime private channels use Supabase authorization directly or a dedicated token route.
- Whether the booking broadcast is published by a database trigger or the pgmq worker. A trigger is simpler and lower latency, but it couples publication to Postgres. A worker is easier to observe and retry.
- Whether public venue pages use full route caching or component-level tagged data. Start with tagged component data to avoid stale personalization.
- The exact cache TTL per surface. Measure first, then set.
