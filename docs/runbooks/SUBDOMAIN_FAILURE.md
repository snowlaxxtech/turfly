# Subdomain resolution failure

## Symptoms

- `{slug}.turfly.live` does not load.
- Certificate warning or DNS error.
- The main domain works but venue hosts fail.
- `/t/{slug}` works while the subdomain does not.
- A custom domain stops resolving.

## Likely causes

- Wildcard DNS record missing or wrong.
- Vercel domain not attached.
- TLS certificate pending or failed.
- Reserved slug conflict.
- Venue slug changed without redirect.
- Custom domain not verified.
- Proxy or deployment protection blocking the host.
- Host header rewritten by a proxy.

## Investigate

1. Resolve DNS for the host and compare with the expected target.
2. Check the certificate and expiry.
3. Check the Vercel project domains.
4. Check the venue slug and status.
5. Check `venue_domains` verification state.
6. Check middleware host parsing and reserved labels.
7. Check whether SSO or deployment protection is applied to the host.
8. Compare with `/t/{slug}`.

## Safe recovery

1. Fix the DNS record with the owner.
2. Attach the wildcard domain in Vercel and wait for certificate issuance.
3. If the slug changed, add a redirect from the old host or slug.
4. If the custom domain is unverified, do not resolve it. Complete verification.
5. If protection is blocking a public host, exclude the public host and keep preview protected.
6. Do not bypass host validation to make a test pass.

## Verify

- The venue host resolves with a valid certificate.
- The correct venue loads.
- `/t/{slug}` renders the same venue.
- Reserved hosts still 404.
- Public hosts work signed out.
- Preview hosts remain protected.

## Escalate

- DNS owner.
- Vercel support if certificate issuance fails.
- Platform owner.
- Venue owner if their custom domain is the cause.
