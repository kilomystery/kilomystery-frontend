CREATE TABLE rewards_campaigns (
  id uuid PRIMARY KEY,
  edition integer NOT NULL UNIQUE CHECK (edition > 0),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','scheduled','active','goal_reached','verification','closed','awarded','archived')),
  config jsonb NOT NULL,
  opens_at timestamptz,
  ends_at timestamptz,
  authorized_at timestamptz,
  authorization_ref text,
  goal_at timestamptz,
  admission_closed_at timestamptz,
  frozen_at timestamptz,
  awarded_at timestamptz,
  grams integer NOT NULL DEFAULT 0 CHECK (grams >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > opens_at)
);
CREATE UNIQUE INDEX rewards_single_running ON rewards_campaigns ((true))
  WHERE state IN ('scheduled','active','goal_reached','verification');

CREATE TABLE rewards_orders (
  campaign_id uuid NOT NULL REFERENCES rewards_campaigns,
  shopify_id text NOT NULL,
  order_name text NOT NULL,
  customer_id text,
  email_key text,
  email_cipher text,
  paid_at timestamptz NOT NULL,
  shopify_updated_at timestamptz NOT NULL,
  record_hash text NOT NULL,
  grams integer NOT NULL CHECK (grams >= 0),
  max_grams integer,
  max_tickets integer,
  gross_cents integer NOT NULL,
  net_cents integer NOT NULL,
  boxes jsonb NOT NULL,
  return_pending boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1,
  PRIMARY KEY (campaign_id,shopify_id)
);
CREATE INDEX rewards_orders_email ON rewards_orders (email_key,paid_at DESC);
CREATE INDEX rewards_orders_shopify ON rewards_orders (shopify_id);

CREATE TABLE rewards_tickets (
  code text PRIMARY KEY,
  campaign_id uuid NOT NULL,
  shopify_id text NOT NULL,
  rule_version text NOT NULL,
  status text NOT NULL CHECK (status IN ('provisional','valid','revoked','winning')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (campaign_id,shopify_id) REFERENCES rewards_orders
);
CREATE INDEX rewards_tickets_order ON rewards_tickets (campaign_id,shopify_id,status);

CREATE TABLE rewards_events (
  id text PRIMARY KEY,
  topic text NOT NULL,
  shopify_id text NOT NULL,
  triggered_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  retry_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  processed_at timestamptz,
  last_error text
);
CREATE INDEX rewards_events_pending ON rewards_events (retry_at,received_at) WHERE processed_at IS NULL;
CREATE INDEX rewards_events_order ON rewards_events (shopify_id,received_at DESC);

CREATE TABLE rewards_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES rewards_campaigns,
  shopify_id text NOT NULL,
  event_id text NOT NULL REFERENCES rewards_events,
  grams_delta integer NOT NULL,
  ticket_delta integer NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (campaign_id,shopify_id) REFERENCES rewards_orders
);
CREATE INDEX rewards_movements_campaign ON rewards_movements (campaign_id,at);

CREATE TABLE rewards_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES rewards_campaigns,
  action text NOT NULL,
  actor text NOT NULL,
  detail jsonb NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rewards_outbox (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('tickets','threshold','login')),
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  retry_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  discarded_at timestamptz,
  last_error text
);
CREATE INDEX rewards_outbox_pending ON rewards_outbox (retry_at) WHERE sent_at IS NULL AND discarded_at IS NULL;

CREATE TABLE rewards_snapshots (
  campaign_id uuid PRIMARY KEY REFERENCES rewards_campaigns,
  body text NOT NULL,
  sha256 char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE rewards_results (
  campaign_id uuid NOT NULL REFERENCES rewards_campaigns,
  code text NOT NULL REFERENCES rewards_tickets,
  role text NOT NULL CHECK (role IN ('winner','reserve','withdrawn')),
  official_ref text NOT NULL,
  accepted_at timestamptz,
  delivered_at timestamptz,
  public_name text,
  PRIMARY KEY (campaign_id,code)
);

CREATE TABLE rewards_sync (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  watermark timestamptz,
  window_end timestamptz,
  cursor text,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text
);
INSERT INTO rewards_sync DEFAULT VALUES;

CREATE TABLE rewards_magic (
  token_hash text PRIMARY KEY,
  email_key text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE rewards_rate (
  bucket text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE FUNCTION rewards_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Rewards immutable record';
END;
$$;
CREATE TRIGGER rewards_movements_immutable BEFORE UPDATE OR DELETE ON rewards_movements
  FOR EACH ROW EXECUTE FUNCTION rewards_append_only();
CREATE TRIGGER rewards_audit_immutable BEFORE UPDATE OR DELETE ON rewards_audit
  FOR EACH ROW EXECUTE FUNCTION rewards_append_only();
CREATE TRIGGER rewards_snapshots_immutable BEFORE UPDATE OR DELETE ON rewards_snapshots
  FOR EACH ROW EXECUTE FUNCTION rewards_append_only();

CREATE TABLE rewards_assets (
  name text PRIMARY KEY,
  type text NOT NULL,
  sha256 text NOT NULL,
  body bytea NOT NULL CHECK (octet_length(body) <= 4000000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER rewards_assets_immutable BEFORE UPDATE OR DELETE ON rewards_assets
  FOR EACH ROW EXECUTE FUNCTION rewards_append_only();

CREATE FUNCTION rewards_protect_campaign() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.authorized_at IS NOT NULL AND
    (OLD.config,OLD.edition,OLD.opens_at,OLD.ends_at,OLD.authorized_at,OLD.authorization_ref)
    IS DISTINCT FROM (NEW.config,NEW.edition,NEW.opens_at,NEW.ends_at,NEW.authorized_at,NEW.authorization_ref) THEN
    RAISE EXCEPTION 'Rewards approved terms are immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER rewards_campaign_immutable_terms BEFORE UPDATE ON rewards_campaigns
  FOR EACH ROW EXECUTE FUNCTION rewards_protect_campaign();

CREATE TABLE rewards_customer_sessions (
  token_hash text PRIMARY KEY,
  email_key text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX rewards_customer_sessions_expiration ON rewards_customer_sessions (expires_at);
