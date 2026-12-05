# SMS and OTP provider setup

Date: 2026-11-03
Status: MSG91 is the selected production provider. Contract, config validation, OTP challenge logic and adapter code exist in the working tree. No production credentials, DLT approval or end-to-end OTP flow is verified.

## 1. Scope

Use MSG91 for transactional SMS OTP only. Do not use it for marketing.

Production flows:

- Player mobile verification before a booking hold or retrieval.
- Owner mobile verification before venue submission or publication.
- Security alerts if the owner enables them.

A development sandbox may generate a visible test code. It must be refused when `NODE_ENV=production`.

## 2. India DLT requirements

Before production SMS in India:

1. Register the principal entity.
2. Register the sender ID.
3. Register the OTP template.
4. Record the DLT template ID and entity ID.
5. Use the approved template without changing variable order.
6. Confirm the provider account is enabled for transactional OTP.

The exact process is provider and jurisdiction specific. Use MSG91 and the DLT portal instructions. Do not claim compliance until the template is approved.

## 3. Environment

```env
SMS_PROVIDER=msg91
MSG91_AUTH_KEY=
MSG91_SENDER_ID=
MSG91_OTP_TEMPLATE_ID=
MSG91_DLT_TE_ID=
OTP_HASH_SECRET=
```

`OTP_HASH_SECRET` must be at least 32 characters and server only. It signs the OTP hash. Rotating it invalidates outstanding challenges.

Optional sandbox only:

```env
SMS_PROVIDER=sandbox
```

The sandbox must be hard-disabled in production.

## 4. OTP security contract

- 6 digits.
- 5 minute expiry.
- One-time use.
- Maximum 5 verification attempts.
- 30 second resend cooldown.
- Per-phone hourly limit.
- Per-IP hourly limit.
- E.164 normalization.
- HMAC hash at rest. No plaintext OTP storage.
- No OTP in logs, analytics, error messages or audit payloads.
- Server-side verification only.
- A client-supplied `verified: true` is ignored.
- A provider success page is not proof. The server checks the stored challenge.

## 5. Required storage

Target tables:

- `phone_verifications`: challenge ID, phone hash or safe reference, code hash, created, expires, attempts, max attempts, used, provider, venue or user scope.
- `verification_attempts`: challenge ID, result, reason code, timestamp, safe IP hash.
- `sms_delivery_logs`: provider message ID, status, safe error code, timestamp.

The current in-memory store is for development and tests only. It is not safe across serverless instances.

## 6. Required limiter

Use Upstash Redis for:

- Per-phone send and verify limits.
- Per-IP send limits.
- Resend cooldown.
- Abuse detection counters.
- One-time challenge lock.

If Redis is unavailable, security-sensitive limits must fail closed or degrade with an alert. Never silently allow unlimited OTP sends because cache is down.

## 7. Flow

### Send

1. Normalize the phone to E.164.
2. Check the user or guest context and rate limits.
3. Generate a random 6 digit code with a cryptographic RNG.
4. Store only the HMAC hash and expiry.
5. Call MSG91 with the approved template.
6. Record the provider message ID.
7. Return a challenge ID and masked phone. Never return the code in production.

### Verify

1. Load the challenge by ID.
2. Confirm it belongs to the phone and scope.
3. Reject used, expired or over-attempted challenges.
4. Compare the hash in constant time.
5. Increment attempts.
6. Mark used on success.
7. Return the verified phone only on success.
8. Write an audit event.

## 8. Error mapping

| Condition | User message | Internal code |
|---|---|---|
| Missing config | Verification is not available | `not_configured` |
| Invalid phone | Enter a valid mobile number | `invalid_phone` |
| Wrong code | Check the code and try again | `invalid_code` |
| Expired | Request a new code | `expired` |
| Used | Request a new code | `already_used` |
| Too many attempts | Request a new code | `too_many_attempts` |
| Cooldown | Wait before resending | `cooldown` |
| Rate limited | Try again later | `rate_limited` |
| Provider failure | Could not send a code, try again | `provider_error` |
| Sandbox in production | Verification unavailable | `not_configured` |

## 9. MSG91 adapter rules

- Timeout every request.
- Do not log the auth key, phone number or OTP.
- Handle HTTP 200 with an error body.
- Map provider errors to stable codes.
- Do not retry a send blindly if the provider may have accepted it. Use an idempotency key or a delivery status check.
- Do not trust a provider verification widget as the only check.

## 10. Verification checklist

- [ ] DLT entity, sender and template approved.
- [ ] Credentials set only on the server.
- [ ] A test OTP is delivered.
- [ ] Correct code verifies once.
- [ ] Wrong code increments attempts.
- [ ] Expiry works.
- [ ] Resend cooldown works.
- [ ] Per-phone and per-IP limits work.
- [ ] Production refuses sandbox.
- [ ] No OTP in logs.
- [ ] Audit and delivery rows exist.
- [ ] Redis outage behaviour is tested.

## 11. Blockers

- MSG91 account and credentials.
- DLT registration and template approval.
- Durable challenge store.
- Redis limiter wiring.
- Server route and UI integration.
- End-to-end test evidence.
