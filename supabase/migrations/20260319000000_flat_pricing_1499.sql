-- Flat launch pricing: ₹1,499 per venue per month, 30-day trial.
-- This is additive and does not delete or rewrite historical plan rows.
-- Existing subscriptions keep their entitlements but use the launch list price.

UPDATE public.subscription_plans
SET
  monthly_price_paise = 149900,
  trial_days = 30,
  updated_at = now()
WHERE code IN ('starter', 'growth');

UPDATE public.subscriptions
SET monthly_price_paise = 149900
WHERE monthly_price_paise NOT IN (149900)
  AND status IN ('trialing', 'active', 'past_due', 'grace');

COMMENT ON COLUMN public.subscription_plans.monthly_price_paise IS
  'Launch list price in paise. Current flat price is 149900 (INR 1,499 per venue per month).';
