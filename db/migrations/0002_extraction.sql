CREATE TABLE extraction_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  conversation_id uuid NOT NULL,
  provider text NOT NULL,
  model text,
  prompt_version text NOT NULL,
  status text NOT NULL CHECK (status IN ('completed', 'failed')),
  error_code text,
  duration_ms integer NOT NULL CHECK (duration_ms >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (conversation_id, workspace_id) REFERENCES conversations(id, workspace_id)
);

CREATE TABLE candidate_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  conversation_id uuid NOT NULL,
  event_index integer NOT NULL CHECK (event_index >= 0),
  kind text NOT NULL CHECK (kind IN ('new_commitment', 'revision_proposed', 'revision_accepted', 'scope_requested', 'reported_complete', 'completion_accepted')),
  title text NOT NULL,
  owner_name text,
  recipient_name text,
  due_date date,
  quote text NOT NULL,
  quote_start integer NOT NULL,
  quote_end integer NOT NULL,
  review_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, event_index),
  UNIQUE (id, workspace_id),
  FOREIGN KEY (conversation_id, workspace_id) REFERENCES conversations(id, workspace_id)
);
CREATE INDEX candidate_events_workspace_status_idx ON candidate_events(workspace_id, status, created_at);
