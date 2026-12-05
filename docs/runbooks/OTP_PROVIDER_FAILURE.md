# OTP provider failure

## Symptoms

- Players or owners do not receive OTP SMS.
- OTP send returns `provider_error` or `not_configured`.
- Verification attempts fail unexpectedly.
- Provider dashboard shows failures, low balance or DLT rejection.
- Resend cooldown or rate limit blocks legitimate users.

## Likely causes

- MSG91 credentials missing or rotated.
- DLT entity, sender ID or template not approved.
- Template mismatch or variable error.
- Low account balance.
- Provider outage.
- Phone number invalid or not E.164.
- Rate limit or abuse rule triggered.
- Sandbox adapter accidentally used in production.

## Investigate

1. Confirm the configured provider and environment without printing credentials.
2. Check the MSG91 dashboard for delivery status and DLT errors.
3. Check whether the send returned a stable error code.
4. Check one test number with owner approval.
5. Check rate limit counters and resend cooldown.
6. Check that the phone is normalized to E.164.
7. Check that the production deployment is not using the sandbox adapter.
8. Check audit and provider logs for the challenge ID.

## Safe recovery

1. If credentials are missing or wrong, correct the server-only values and redeploy.
2. If DLT or template approval is missing, disable OTP-dependent actions and show an honest message. Do not bypass verification.
3. If the provider is down, offer a documented fallback only if the owner has approved one. Do not generate a fake code.
4. If a user is rate limited, explain the retry window.
5. If abuse is suspected, keep the limit and escalate.
6. Never log or return the OTP.

## Verify

- A test OTP is delivered and verifies once.
- Reuse and expiry are rejected.
- Attempt limit and resend cooldown work.
- The provider dashboard shows delivery.
- Production is not using the sandbox.

## Escalate

- Platform owner.
- MSG91 support with sender ID, template ID and timestamp. Do not share secrets.
- Security owner if abuse is suspected.
