-- Dual-track pricing: widen the entitlement tier CHECK to the six plan tiers,
-- add plan bookkeeping to users, and add scoped API keys for the metered
-- developer / Agent Gate endpoints (see shared/plans.ts).
--
-- Widening a CHECK constraint means rebuilding `users`. `vehicle_profiles` and
-- `saved_routes` carry FK children, so enforcement is deferred to commit time —
-- D1 migrations cannot toggle `PRAGMA foreign_keys` mid-file.

PRAGMA defer_foreign_keys = true;

CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  subscription_tier TEXT NOT NULL DEFAULT 'free'
    CHECK (subscription_tier IN ('free', 'solo_pro', 'solo_lifetime', 'fleet', 'api_growth', 'api_scale')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  pro_since INTEGER,
  pro_until INTEGER,
  -- Dual-track plan bookkeeping.
  billing_cycle TEXT CHECK (billing_cycle IN ('monthly', 'lifetime')),
  vehicle_quantity INTEGER,
  stripe_price_id TEXT
);

INSERT INTO users_new (id, email, created_at, subscription_tier, stripe_customer_id, stripe_subscription_id, pro_since, pro_until)
  SELECT id, email, created_at,
         CASE WHEN subscription_tier = 'pro' THEN 'solo_pro' ELSE subscription_tier END,
         stripe_customer_id, stripe_subscription_id, pro_since, pro_until
    FROM users;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);

-- Scoped API keys minted on api_growth / api_scale checkout fulfilment.
-- `key` follows the estate's plaintext-lookup convention (cf. the KV `svc:{key}`
-- service keys) so the owner can re-read an issued key from the dashboard.
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('api_growth', 'api_scale')),
  quota INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  period_start INTEGER NOT NULL DEFAULT (unixepoch()),
  revoked_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key ON api_keys(key);
