CREATE TABLE rewards_test_email (
  id uuid PRIMARY KEY,
  state text NOT NULL CHECK (state IN ('sending','accepted','failed','delivered','bounced','delivery_delayed','complained')),
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 3),
  request_cipher text NOT NULL,
  provider_id uuid,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
