# Email provider setup

Date: 2026-11-03
Status: boundary code exists. Credentials and DNS are not configured in this repository. No delivery is verified.

## 1. Architecture

| Path | Provider | Use |
|---|---|---|
| Supabase Auth SMTP | Approved SMTP provider | Verification, password reset, email change, magic link |
| Product email primary | Resend | Booking confirmation, cancellation, reminder, owner alert, staff invite |
| Product email fallback | Brevo | Failover when Resend is missing or fails |

The application must not send auth email through the product email adapter. Supabase Auth owns auth tokens and templates.

## 2. Code boundary

Current files:

- `web/src/lib/notifications/email.ts`
- `web/src/lib/notifications/email-config.ts`
- `web/src/lib/notifications/email-providers.ts`

Behaviour:

- `EMAIL_PROVIDER_PRIMARY=resend` is the default.
- `EMAIL_PROVIDER_FALLBACK=brevo` is the default failover.
- The adapter tries the primary and falls back on failure.
- Missing credentials return `configured: false` and `sent: false`.
- The caller must show a copyable fallback or `NOT_CONFIGURED` state.
- Message bodies and recipient data must never be logged.
- Provider error codes are stable and safe.

Repository caveat: the failover code was uncommitted during this documentation pass. Treat it as a candidate until CI, review and staging delivery tests pass.

## 3. Environment

```env
EMAIL_PROVIDER_PRIMARY=resend
EMAIL_PROVIDER_FALLBACK=brevo
RESEND_API_KEY=
BREVO_API_KEY=
EMAIL_FROM="Turfly <bookings@turfly.live>"
```

Optional backwards compatibility:

```env
EMAIL_PROVIDER=resend
```

Do not set both a deprecated single provider and a conflicting primary. Validate one source of truth.

## 4. Resend setup

1. Create a Resend account.
2. Add the sending domain.
3. Add the DNS records Resend provides.
4. Verify the domain.
5. Create an API key restricted to sending.
6. Set `RESEND_API_KEY` on the server.
7. Send a test to an owned address.
8. Check the Resend delivery log.

None of these credentials belong in Git or a `NEXT_PUBLIC_*` variable.

## 5. Brevo setup

1. Create a Brevo account.
2. Authenticate the sending domain.
3. Add SPF, DKIM and DMARC records as instructed.
4. Create an API key with the minimum scope.
5. Set `BREVO_API_KEY`.
6. Send a fallback test with Resend disabled in staging.
7. Confirm the failover reason is logged without secrets.

## 6. DNS

Minimum records:

- SPF authorises the sending providers.
- DKIM signs messages for the domain.
- DMARC publishes a policy and a reporting address.
- The `From` domain matches the authenticated domain.
- A reply-to address is monitored.

Do not publish a strict DMARC reject policy until both providers pass alignment tests. Do not claim deliverability until a real inbox receives the message.

## 7. Supabase Auth SMTP

1. Open Supabase Auth settings.
2. Enable custom SMTP.
3. Enter host, port, user, password and sender.
4. Set the site URL and allowed redirect URLs.
5. Customise verification, recovery and email change templates.
6. Send a test verification and password reset.
7. Confirm the link returns to the correct environment.
8. Confirm tokens never appear in logs or analytics.

Use a dedicated SMTP credential. Do not reuse the product email API key.

## 8. Required email events

| Event | Recipient | Notes |
|---|---|---|
| Verification | New user | Supabase Auth |
| Password reset | User | Supabase Auth |
| Email change | User | Supabase Auth |
| Booking confirmation | Player | Product email, after commit |
| Booking cancellation | Player and owner | Product email |
| Booking reminder | Player | Scheduled job |
| Owner new booking | Owner or staff | Preference aware |
| Refund update | Player | Product email |
| Staff invitation | Invitee | Copyable link fallback |
| Subscription notice | Owner | Product email |
| Incident alert | Platform owner | Operational email |

## 9. Delivery logging

Target table `email_delivery_logs`:

- Message ID.
- Provider.
- Template and version.
- Recipient hash or safe reference, not the raw address in logs.
- Venue ID where applicable.
- Status: queued, sent, delivered, bounced, complained, failed.
- Provider message ID.
- Safe error code.
- Attempt count and timestamp.

Provider webhooks must be signature verified before updating status. A bounce or complaint must suppress future sends to that address when appropriate.

## 10. Security

- Never log the API key, message body, OTP, token or full recipient.
- Escape interpolated values in HTML.
- Validate the from address and reject header injection.
- Rate limit sends per recipient and per venue.
- Use an idempotency key per business event.
- Do not allow an owner to set an arbitrary from address.
- Keep product email separate from auth email.

## 11. Verification checklist

- [ ] Resend domain verified.
- [ ] Brevo domain verified.
- [ ] SPF, DKIM and DMARC pass.
- [ ] Supabase SMTP sends verification and reset.
- [ ] Product email sends confirmation.
- [ ] Resend failure falls back to Brevo.
- [ ] Missing credentials show not configured.
- [ ] Delivery log records a safe status.
- [ ] No secret or PII appears in logs.
- [ ] Bounce suppression works.
