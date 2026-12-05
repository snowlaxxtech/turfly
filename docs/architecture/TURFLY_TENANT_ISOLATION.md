# Turfly tenant isolation

Date: 2026-11-03
Status: architecture contract plus current-state notes. RLS and RPC enforcement exist. Several automated adversarial cases are still missing.

## 1. Invariants

1. A venue is the tenant boundary. Every tenant-owned row carries or derives `venue_id`.
2. `venue_id` is immutable for a tenant record. Slugs and custom domains are routing labels and may change.
3. A user may belong to many venues. Membership is explicit in `venue_members`.
4. Platform admin is a platform capability, not a venue role. It must never be granted by a client or an email-domain check.
5. Every authenticated read and write is scoped by membership and permission. RLS is the final database guard.
6. Guest personal data is private. Public availability and public venue data use safe projections.
7. Service-role access is server only and must never be returned to a browser.
8. Realtime subscriptions, storage paths, caches, jobs and exports are tenant-scoped.
9. Suspension stops new public bookings. It does not delete bookings, payments, customers or audit history.
10. A venue cannot read, write, subscribe to, cache or export another venue's data.

## 2. Identity and role model

### 2.1 Current model

- `auth.users` is the identity root.
- `profiles` holds display and contact data.
- `owner_accounts` is the owner or business identity with a status.
- `venue_members` links a user to a venue with role `owner`, `manager`, `staff` or `bookings_only`.
- `venue_permissions` holds explicit permission grants and revocations.
- `platform_roles` currently supports `platform_admin` and `support_agent`.

### 2.2 Target model

Add explicit platform roles and permissions:

| Role | Intended scope |
|---|---|
| `SUPER_ADMIN` | Full platform control, role assignment, destructive approvals |
| `PLATFORM_ADMIN` | Venue, user, subscription and configuration management |
| `SUPPORT_ADMIN` | Read-only tenant context, support sessions, no finance mutations |
| `FINANCE_ADMIN` | Payments, refunds, subscriptions, reconciliation, no venue content |
| `OPERATIONS_ADMIN` | Queues, incidents, feature flags, health, no refunds |
| `READ_ONLY_AUDITOR` | Audit and compliance reads only |

Permissions must be centrally defined and checked server side. A role name in a JWT or a hidden button is not authorization.

### 2.3 Venue permissions

Existing permission keys include booking, finance, pricing, resources, staff, website, export, reviews and notification management. Rules:

- Owner has every permission.
- Manager defaults to operational permissions; finance and refund still require explicit checks.
- Staff are explicit-only.
- `bookings_only` defaults to booking view, booking manage, check-in and collection.
- A revoked membership returns false for every permission.
- Only an owner or platform admin may grant refund or staff management to a restricted role.
- Permission changes are audited.

## 3. Resolution boundary

The tenant resolver must reject before it queries:

- Missing or malformed Host.
- Multiple Host values, commas, paths, userinfo, control characters.
- Punycode or IDN labels.
- Labels longer than 63 characters or hosts longer than 253 characters.
- A reserved system label.
- More than one label below the root domain.
- A custom domain that is not verified.
- A venue that does not exist.
- A venue that is not public for a public route.

A public 404 must not reveal whether a hidden venue exists. An authenticated owner may see a preview banner when the venue is not public.

## 4. Database isolation

### 4.1 Tables

Tenant tables include venues, venue members, courts, hours, price rules, closures, holds, bookings, payments, refunds, subscriptions, reviews, coupons, promotions, branding, media, domains, notifications, review requests, QR tokens, check-ins, offline collections, daily closings, cash handovers and settlements.

Every table must:

- Have RLS enabled.
- Revoke `PUBLIC` access.
- Grant the minimum operation to `anon` or `authenticated`.
- Scope policies by membership, ownership or platform role.
- Avoid `SELECT *` in public views and APIs.

### 4.2 Functions

`SECURITY DEFINER` functions must:

- Set a fixed `search_path`.
- Resolve the caller with `auth.uid()` or `auth.role()`.
- Check membership, permission or platform role.
- Validate every identifier against the parent venue.
- Avoid dynamic SQL.
- Grant execute only to the roles that need it.
- Write audit rows for privileged actions.

### 4.3 Views

`public_venues` exposes only public fields. `public_venue_day` exposes availability without PII. Views used by authenticated clients must set `security_invoker` where they rely on base-table RLS, unless they are deliberately restricted and documented.

### 4.4 Service role

The service role is used for:

- Signed webhook processing.
- Durable job enqueue and consumption.
- Platform admin mutations that must bypass RLS after explicit server authorization.
- Scheduled maintenance.
- Provider reconciliation.

Rules:

- Never import the admin client into a client component.
- Never log the key or include it in an error message.
- Authorize the caller before using the admin client.
- Scope every query by the resolved tenant or resource.
- Record an audit event with actor, action, target and reason.

## 5. Application isolation

Every route, server action and API handler must:

1. Resolve the host or route tenant.
2. Authenticate the user when required.
3. Load membership for the specific venue.
4. Check the effective permission for the operation.
5. Validate the input with a schema.
6. Resolve money, status and identifiers on the server.
7. Write only within the resolved tenant.
8. Revalidate caches for that tenant only.

A UI check is a convenience. It is not authorization.

## 6. Storage isolation

- Bucket: `venue-images`.
- Object key: `venue-images/{venue_id}/{file}`.
- Upload requires authenticated membership in that venue.
- MIME and size are validated before upload.
- Public reads are allowed only for public venue assets.
- Private documents, KYC files and invoices must not use the public bucket.
- Provider KYC collection should happen at the provider, not in Turfly storage.

## 7. Realtime isolation

Target:

- Private channels named `venue:{venue_id}:bookings`.
- Server-issued authorization or RLS-backed subscription.
- Membership and permission checked before subscription.
- Payload contains event type, booking ID, court ID, time range and status only.
- No customer name, phone, email, payment reference or amount.
- A venue A subscriber cannot join venue B.
- Duplicate events are ignored through an event ID.
- Polling fallback re-reads the database.

Current:

- Notification bell subscribes to `postgres_changes` on `notifications`.
- RLS filters rows by recipient and venue.
- There is no booking broadcast channel yet.

## 8. Cache isolation

- Public cache keys include `venue:{venue_id}` and a version or tag.
- Private data is never cached in a shared layer.
- Redis keys use `turfly:{namespace}:v1:t:{tenant_id}:v:{venue_id}`.
- A key with no tenant scope is invalid for tenant data.
- Cache invalidation after a write is scoped to the affected venue and entity.
- A cache miss must not fall back to another tenant's data.

## 9. Job and export isolation

- Job payloads use IDs, not personal data.
- `background_jobs.venue_id` is optional but required for tenant work.
- A worker must re-read the resource and verify it still belongs to the job venue.
- Exports require the `export_data` permission and a date range.
- Export rows are filtered by venue and audited.
- Dead letter replay must preserve the original tenant scope.

## 10. Threat and test matrix

| ID | Attack | Expected result | Current coverage | Status |
|---|---|---|---|---|
| ISO-01 | Venue A reads venue B bookings by ID | 404 or empty, no data | pgTAP and db smoke recorded | Covered |
| ISO-02 | Venue A updates venue B court or price | RLS or RPC rejection | pgTAP recorded | Covered |
| ISO-03 | Venue A reads venue B customer details | No access | partial | Needs explicit test |
| ISO-04 | Venue A creates a booking for venue B | RPC rejects | SQL recorded | Covered |
| ISO-05 | Anonymous user reads a draft venue | 404, no existence oracle | recorded | Covered |
| ISO-06 | Owner self-approves a venue | Rejected | recorded | Covered |
| ISO-07 | Staff grants owner or refund without permission | Rejected | recorded | Covered |
| ISO-08 | Venue A subscribes to venue B realtime | Subscription denied | no booking channel | Must add |
| ISO-09 | Venue A reads venue B storage object | Denied | policy recorded | Covered |
| ISO-10 | Venue A invalidates venue B cache | No effect | no tag cache | Must add |
| ISO-11 | Normal owner calls a platform admin API | 403 | recorded | Covered |
| ISO-12 | Support admin performs a finance refund | 403 | no role split | Must add |
| ISO-13 | Malformed or reserved host resolves a venue | 400 or 404 | unit tests recorded | Covered |
| ISO-14 | Custom domain not verified resolves | 404 | recorded | Covered |
| ISO-15 | Job payload from venue A modifies venue B | Rejected | worker uncommitted and unscheduled | Must add |
| ISO-16 | Export returns rows outside the requested venue | Rejected | RPC recorded, CSV route follow-up | Partial |
| ISO-17 | Suspended owner accesses tenant | Denied | recorded | Covered |
| ISO-18 | Suspended venue accepts new booking | Rejected | recorded | Covered |

## 11. Lifecycle rules

### Suspension

- Set venue or owner status.
- Public pages stop resolving or show unavailable.
- New bookings are blocked.
- Existing bookings remain readable by owner and customer.
- Refunds and cancellations remain possible.
- Data is retained.
- Action is audited with reason.

### Subscription lapse

- `ACTIVE` to `GRACE_PERIOD` to `RESTRICTED` to `ARCHIVED`.
- Public visibility stops according to the plan.
- Historical bookings, payments and customer records remain.
- Owner can view, export and renew.
- Confirmed customer bookings are not silently cancelled.

### Archive

- Owner or manager may archive only when no future confirmed bookings exist, or after resolving them.
- Public pages stop.
- Historical data remains.
- Audit records remain.

### Deletion

- Account closure requires a retention review.
- Bookings, payments, refunds and audit records follow the approved retention schedule.
- Provider-held KYC remains at the provider.
- Deletion is never a side effect of subscription expiry.

## 12. Operational checks before inviting staff

1. Apply the role and permission migration.
2. Create the first super admin through a server-side bootstrap.
3. Require MFA for every privileged account.
4. Remove unused `support_agent` grants or map them to `SUPPORT_ADMIN`.
5. Run the threat matrix in staging.
6. Verify audit rows for every privileged action.
7. Verify support sessions expire and display a banner.
8. Verify a suspended owner cannot access any tenant route.
