# Deployment rollback

## Symptoms

- Production build fails.
- Health or readiness fails after a deploy.
- Booking or payment error rate rises after a release.
- A migration breaks a query or RPC.
- The new release is missing an environment variable.
- Users report a regression immediately after deploy.

## Likely causes

- Bad code or configuration.
- Missing or wrong environment variable.
- Incompatible migration.
- Dependency or runtime change.
- Build cache or root directory issue.
- Provider credential mismatch.

## Investigate

1. Identify the release SHA, deploy time and first failing request ID.
2. Check the Vercel build and runtime logs.
3. Check `/api/health` and `/api/ready`.
4. Check the error rate and the failing route.
5. Check whether a migration ran.
6. Confirm the Root Directory is still `web`.
7. Confirm the environment variables exist without printing values.
8. Check whether the issue is limited to one host or function.

## Safe recovery

1. If the previous release is healthy, roll back the deployment in Vercel.
2. If a migration is the cause, do not rewrite it. Apply a forward fix or restore only with an incident plan.
3. If a secret is missing, restore it and redeploy.
4. If the root directory is wrong, correct it and rebuild.
5. If a provider changed, disable the affected feature flag rather than faking success.
6. Freeze further deploys until the rollback is verified.
7. Record the rollback time, release and reason.

## Verify

- Health and readiness return 200.
- A public venue page loads.
- Owner login and MFA work.
- A booking hold and a pay-at-venue confirmation work in staging.
- Payment webhooks verify a test event.
- Error rate returns to baseline.
- The rolled-back release is the one serving traffic.

## Escalate

- Platform owner.
- Release owner.
- Database owner if a migration is involved.
- Provider support if the failure is external.
