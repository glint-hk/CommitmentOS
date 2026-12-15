CREATE TABLE demo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES workspaces(id),
  token_hash char(64) NOT NULL UNIQUE,
  next_step integer NOT NULL DEFAULT 0 CHECK (next_step BETWEEN 0 AND 5),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demo_sessions_expiry_idx ON demo_sessions(expires_at);
