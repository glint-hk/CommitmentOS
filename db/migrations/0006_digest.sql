CREATE TABLE digest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  for_date date NOT NULL,
  items jsonb NOT NULL,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, for_date)
);
CREATE INDEX digest_runs_recent_idx ON digest_runs(workspace_id, for_date DESC);
