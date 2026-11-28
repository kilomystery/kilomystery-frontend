CREATE TABLE rewards_environment (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  environment text NOT NULL CHECK (environment IN ('production','preview','local')),
  shop text CHECK (shop IS NULL OR shop ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
  initialized_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rewards_admin_sessions (
  token_hash char(64) PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX rewards_admin_sessions_expiry ON rewards_admin_sessions (expires_at);
