# Environment Variables

Names and purposes only. Never commit values. `web/.env.example` contains empty placeholders; local and deployment values stay outside git.

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser/server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser/server | Supabase publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser/server | Legacy anon key alias |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Admin/webhook jobs; never expose |
| `SUPABASE_DB_URL` | local/tooling only | Direct Postgres migration/smoke URL |
| `ROOT_DOMAIN` | server | Apex domain for venue subdomains |
| `NEXT_PUBLIC_ROOT_DOMAIN` | browser/server | Public fallback for root domain |
| `NEXT_PUBLIC_APP_URL` | browser/server | Canonical main app origin |
| `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` | browser | Shows Google sign-in when configured |
| `NEXT_PUBLIC_ENABLE_PHONE_OTP` | browser | Customer phone OTP capability flag |
| `NEXT_PUBLIC_ANALYTICS_ENABLED` | browser | Enables privacy-first Web Vitals reporting (default on; set false to disable) |
| `ANALYTICS_PROVIDER` | server | `posthog` enables the optional analytics adapter |
| `POSTHOG_API_KEY` / `POSTHOG_HOST` | server | Optional PostHog delivery credentials |
| `CSP_REPORT_URI` | server | CSP violation report endpoint |
| `PAYMENT_MODE` | server | `unconfigured`, `mock`, `live` |
| `PAYMENT_PROVIDER` | server | Payment adapter name |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | server only | Provider credentials |
| `PAYMENT_PROVIDER_API_BASE` | server | Provider API base |
| `EMAIL_PROVIDER` | server | `resend` or configured adapter |
| `RESEND_API_KEY` / `EMAIL_FROM` | server | Email delivery |
| `E2E_CUSTOMER_EMAIL` / `E2E_CUSTOMER_PASSWORD` | test | Credential-gated customer test |
| `E2E_OWNER_EMAIL` / `E2E_OWNER_PASSWORD` | test | Credential-gated owner test |
| `E2E_BASE_URL` | test | Overrides the default `http://localhost:3000` Playwright base URL; when set, Playwright does not start its own dev server |

`NEXT_PUBLIC_*` values are public. Never place service-role, DB, payment or email secrets in them.

## Target upgrade variables

These names are required only when the corresponding capability is implemented and provisioned. Do not set a provider key and assume the feature is live. Current code may still use the legacy names above.

| Variable | Scope | Purpose | Status |
|---|---|---|---|
| `NEXT_PUBLIC_PLATFORM_URL` | browser/server | Canonical platform console origin | Target |
| `EMAIL_PROVIDER_PRIMARY` | server | `resend` | Code boundary present, credentials required |
| `EMAIL_PROVIDER_FALLBACK` | server | `brevo` | Code boundary present, credentials required |
| `BREVO_API_KEY` | server only | Brevo fallback | Credentials required |
| `EMAIL_PROVIDER` | server | Legacy single-provider alias | Current |
| `RESEND_API_KEY` / `EMAIL_FROM` | server only | Resend primary | Credentials required |
| `SMS_PROVIDER` | server | `msg91` or `sandbox` | Contract present, credentials required |
| `MSG91_AUTH_KEY` | server only | MSG91 API key | Credentials required |
| `MSG91_SENDER_ID` | server | DLT sender ID | Credentials required |
| `MSG91_OTP_TEMPLATE_ID` | server | DLT OTP template | Credentials required |
| `MSG91_DLT_TE_ID` | server | DLT template entity ID | Credentials required |
| `OTP_HASH_SECRET` | server only | HMAC secret for OTP hashes, 32+ characters | Required for OTP |
| `UPSTASH_REDIS_REST_URL` | server only | Managed Redis endpoint | Approved, credentials required |
| `UPSTASH_REDIS_REST_TOKEN` | server only | Managed Redis token | Approved, credentials required |
| `CASHFREE_CLIENT_ID` | server only | Cashfree client or app ID | Code boundary, credentials required |
| `CASHFREE_CLIENT_SECRET` | server only | Cashfree client secret | Code boundary, credentials required |
| `CASHFREE_API_BASE` | server | Provider API base, sandbox or production | Code boundary |
| `CASHFREE_API_VERSION` | server | Cashfree API version, default `2023-08-01` | Code boundary |
| `UPI_QR_VPA` | server only | Merchant UPI address for dynamic QR | Code boundary, merchant approval required |
| `UPI_QR_PAYEE_NAME` | server/browser display | Payee name shown in the UPI intent | Code boundary |
| `SENTRY_DSN` | server | Sentry project DSN | Instrumentation present, credentials required |
| `NEXT_PUBLIC_SENTRY_DSN` | browser | Browser Sentry DSN when enabled | Optional |
| `SENTRY_ORG` / `SENTRY_PROJECT` | build only | Source map upload identifiers | Credentials required |
| `SENTRY_AUTH_TOKEN` | build only | Source map upload | Credentials required |
| `SENTRY_TRACES_SAMPLE_RATE` | server/browser | Sentry trace sampling override | Optional |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | server | Managed OTLP endpoint | Instrumentation present, credentials required |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | server | Traces-specific endpoint override | Optional |
| `OTEL_EXPORTER_OTLP_HEADERS` | server only | OTLP auth headers | Credentials required |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | server only | Traces-specific headers | Optional |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | server | `http/protobuf` or `http/json` | Optional |
| `OTEL_SERVICE_NAME` | server | Service name in traces, default `turfly-web` | Optional |
| `OTEL_SDK_DISABLED` | server | Kill switch for OTel export | Optional |
| `WORKER_SECRET` | server only | Authenticates the job worker invocation | Target |
| `CRON_SECRET` | server only | Authenticates scheduled routes | Target |
| `PLATFORM_ADMIN_BOOTSTRAP_EMAIL` | setup only | First admin bootstrap, never a password | Target |
| `META_WHATSAPP_ACCESS_TOKEN` | server only | Direct Meta WhatsApp Cloud API permanent system token (utility templates only) | Code boundary present, credentials required |
| `META_WHATSAPP_PHONE_NUMBER_ID` | server only | Direct Meta WhatsApp Cloud API phone number ID | Code boundary present, credentials required |
| `NEXT_PUBLIC_LEGAL_ENTITY_NAME` | browser/server | Registered legal entity name displayed on `/grievance`, `/terms`, `/contact`, and JSON-LD | Optional override |
| `NEXT_PUBLIC_REGISTERED_ADDRESS` | browser/server | Registered physical address displayed on `/grievance`, `/contact`, and JSON-LD | Optional override |
| `NEXT_PUBLIC_GRIEVANCE_OFFICER` | browser/server | Named Grievance Officer displayed on `/grievance` and `/contact` | Optional override |

Rules:

- `NEXT_PUBLIC_*` is public. Never put a secret there.
- `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `BREVO_API_KEY`, `MSG91_AUTH_KEY`, `OTP_HASH_SECRET`, `UPSTASH_REDIS_REST_TOKEN`, `CASHFREE_CLIENT_SECRET`, `UPI_QR_VPA`, `SENTRY_AUTH_TOKEN` and `OTEL_EXPORTER_OTLP_HEADERS` are server only.
- Cashfree may call the credential an App ID and Secret Key. The application code currently reads `CASHFREE_CLIENT_ID` and `CASHFREE_CLIENT_SECRET`; map provider labels to these names rather than inventing a third pair.
- An unconfigured provider must return `NOT_CONFIGURED` and must not be simulated.
- Validate names at provider initialization. Do not print values.
- `PAYMENT_MODE=mock` is refused in production.
