# Owner signup and authentication

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

Routes: `/owner/signup`, `/owner/register` (alias), `/owner/login`,
`/owner/onboarding`, `/owner/dashboard`. Shared forms live in
`components/common/AuthForm.tsx`; server actions in `app/auth/auth-actions.ts`.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Email and password

**IT.** Owner signup collects full name, email and password. It calls Supabase
`auth.signUp` with `account_type=owner` metadata and upserts `profiles` when a
session is returned. Passwords are validated at 8-72 characters; email max 120;
name 2-80. No confirmation-password field, terms checkbox, or mobile field is
present.

Login uses Supabase `signInWithPassword`, upserts a missing profile, then
redirects to the supplied `next`. `next` is accepted only when it starts with a
single `/`; protocol-relative and external URLs fall back safely. Without
`next`, the shared action falls back to `/account`; the `ownerSignIn` fallback
to `/owner/dashboard` is unreachable because the shared action already
redirected.

If Supabase is not configured, both actions return an explicit “not configured”
message. There is no demo login, auto-login, or client-created session.

## Google sign-in

**NI / CR.** No `signInWithOAuth` call, no Google button, no provider consent
screen setup, and no OAuth callback route exist. Enabling Google requires:

1. Google Cloud OAuth client and consent-screen approval (**CR**).
2. Supabase Auth provider configuration (**CR**).
3. An application callback route using `exchangeCodeForSession` (**NI**).
4. Owner/player account-linking rules that never merge on an unverified email
   match (**NI**).

Do not display a Google button until all four exist and are tested.

## Email verification and password reset

**CR / NI.** Supabase email delivery requires SMTP. `requestPasswordReset`
sends a reset link to `/auth/verify`, which is guidance only. There is no
`/owner/auth/callback`, `/owner/verify-email`, `/owner/reset-password`, or
password-update form, and no `exchangeCodeForSession` handler. As a result:

- Password sign-in works when a user already exists.
- Confirmation and reset delivery depend entirely on provider configuration.
- A reset link cannot currently complete an in-app password update.
- `/owner/verify-mobile` and `/owner/reset-password` from the master spec do
  not exist.

## Mobile OTP

**CR.** `/auth/otp` and `sendPhoneOtp` / `verifyPhoneOtp` exist, but everything
is gated by `NEXT_PUBLIC_ENABLE_PHONE_OTP=true`. When disabled the page states
that SMS is unavailable; no code is simulated. When enabled it uses Supabase
`signInWithOtp` and `verifyOtp` with E.164 `+91` numbers.

Current limits:

- OTP is optional, not mandatory for owner publication.
- There is no resend countdown, paste-friendly six-box input, or change-number
  flow beyond re-entering the form.
- Rate limiting is delegated to Supabase Auth; the app adds no OTP-specific
  limiter.
- `profiles.phone` is not proof of verification. No publication or sensitive
  action checks a server-side verified phone claim.
- Google and email accounts are not linked by phone.

Do not treat `profiles.phone` or a client boolean as verification. A future
gate must read trusted Auth state, not a profile column.

## Callbacks and return URLs

**NI.** The expected callback routes are absent:

```text
/owner/auth/callback
/owner/verify-email
/owner/verify-mobile
/owner/reset-password
```

Owner-protected routes redirect to `/owner/login?next=<relative-path>`.
`requireVenueAccess` uses the current path, so after login the owner returns to
the requested workspace. Return URLs are relative only; cross-host returns are
not implemented.

## Session and cookie behaviour

**IT.** `middleware.ts` creates an `@supabase/ssr` server client, calls
`getUser()` (not `getSession()`), and refreshes cookies on the response. Server
actions and guards re-call `getUser()`. Cookies are written without a `Domain`
attribute, so they are host-only by default.

Consequences:

- A root-domain session is not shared with venue subdomains.
- Venue-subdomain `/admin` would require its own login and callback; that route
  does not exist.
- There is no parent-domain cookie, no shared SSO, and no cross-tenant session
  leakage by cookie scope.
- Middleware protects `/account`, `/admin`, `/platform-admin`, and `/owner/*`
  except login/register/signup. API authorization is still enforced in handlers
  and RLS, not middleware alone.

## Authorization and security

**IT.** `getGuardContext` resolves the Auth user, profile, platform-admin claim,
and venue memberships. `requireOwner`, `requireVenueAccess`, `requireUser`, and
`requirePlatformAdmin` redirect rather than trusting a client flag. Platform
admin access is read from `platform_roles`; signup cannot grant it.

Known gaps (**NI**): roles are not differentiated for most owner pages, staff
can be invited by any member, and membership guards do not distinguish
`bookings_only` from `owner`. Do not claim role-scoped access until server
actions and navigation enforce it.

## Required before launch

1. Configure Supabase SMTP and verify confirmation/reset links end to end.
2. Add callback and update-password routes; test PKCE exchange.
3. Decide whether phone verification is mandatory; if yes, enforce it in SQL
   before publication and sensitive actions.
4. Configure Google OAuth only after consent-screen approval.
5. Add OTP rate-limit UX and abuse monitoring with the SMS provider.
