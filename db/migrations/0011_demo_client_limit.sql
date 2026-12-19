ALTER TABLE demo_sessions ADD COLUMN client_hash char(64)
  CHECK (client_hash IS NULL OR client_hash ~ '^[0-9a-f]{64}$');
CREATE INDEX demo_sessions_client_created_idx ON demo_sessions(client_hash, created_at DESC)
  WHERE client_hash IS NOT NULL;
