# Email delivery failure

## Symptoms

- Users do not receive verification, reset, booking or owner emails.
- Provider returns 4xx or 5xx.
- Bounce or complaint rate rises.
- Email job retries or lands in dead letter.
- The UI says email is configured but no message arrives.

## Likely causes

- Missing or rotated Resend or Brevo key.
- From address not verified or wrong domain.
- SPF, DKIM or DMARC failure.
- Provider rate limit or account suspension.
- Invalid recipient address.
- Template or variable error.
- Worker not running.
- Message marked as spam by the recipient.

## Investigate

1. Identify the flow, recipient domain, provider, job ID and request ID.
2. Check the provider dashboard delivery and bounce status.
3. Check DNS records for SPF, DKIM and DMARC.
4. Check the `email_delivery_logs` and job ledger once implemented.
5. Check the retry and dead letter state.
6. Check the from address and reply-to.
7. Confirm the primary provider failed and the fallback was attempted.
8. Do not log the message body or recipient personal data.

## Safe recovery

1. If the primary provider is down, confirm fallback to Brevo is enabled and working.
2. If DNS is broken, fix DNS with the owner and wait for propagation.
3. If the from address is wrong, correct configuration and redeploy.
4. If a job is dead-lettered, fix the cause and replay through the audited job action.
5. If a single address is invalid, mark it and do not retry forever.
6. If the worker is down, follow `QUEUE_BACKLOG.md`.
7. Never claim delivery without provider acceptance.

## Verify

- A test message is accepted by the provider.
- The provider dashboard shows delivered or bounced.
- The fallback path is logged with a reason.
- The job status is succeeded or dead-lettered with a safe error.
- The UI reflects the true state.

## Escalate

- Platform owner.
- Resend or Brevo support for account or deliverability issues.
- DNS owner.
- Security owner if abuse or phishing is suspected.
