CREATE TABLE commitment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence bigint GENERATED ALWAYS AS IDENTITY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  commitment_id uuid NOT NULL,
  candidate_id uuid NOT NULL UNIQUE,
  conversation_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('CREATED', 'MATCH_CONFIRMED', 'DEADLINE_PROPOSED', 'DEADLINE_ACCEPTED', 'COMPLETION_REPORTED', 'COMPLETION_ACCEPTED')),
  evidence_quote text NOT NULL,
  quote_start integer NOT NULL,
  quote_end integer NOT NULL,
  previous_state jsonb,
  next_state jsonb NOT NULL,
  actor text NOT NULL,
  verification_status text NOT NULL DEFAULT 'human_reviewed',
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (commitment_id, sequence),
  FOREIGN KEY (commitment_id, workspace_id) REFERENCES commitments(id, workspace_id),
  FOREIGN KEY (candidate_id, workspace_id) REFERENCES candidate_events(id, workspace_id),
  FOREIGN KEY (conversation_id, workspace_id) REFERENCES conversations(id, workspace_id)
);
CREATE INDEX commitment_events_history_idx ON commitment_events(workspace_id, commitment_id, sequence);

CREATE TABLE candidate_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  candidate_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('approved', 'rejected', 'edited')),
  actor text NOT NULL,
  previous_value jsonb,
  next_value jsonb,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (candidate_id, workspace_id) REFERENCES candidate_events(id, workspace_id)
);
