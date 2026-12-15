CREATE TABLE commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  project text NOT NULL,
  title text NOT NULL,
  owner_name text,
  recipient_name text,
  original_due_date date,
  current_due_date date,
  proposed_due_date date,
  status text NOT NULL CHECK (status IN ('active', 'in_progress', 'reported_complete', 'closed', 'cancelled', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id)
);
CREATE INDEX commitments_workspace_project_idx ON commitments(workspace_id, project);

ALTER TABLE candidate_events ADD COLUMN linked_commitment_id uuid;
ALTER TABLE candidate_events ADD CONSTRAINT candidate_link_workspace_fk
  FOREIGN KEY (linked_commitment_id, workspace_id) REFERENCES commitments(id, workspace_id);

CREATE TABLE match_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  candidate_id uuid NOT NULL,
  previous_commitment_id uuid,
  selected_commitment_id uuid,
  actor text NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (candidate_id, workspace_id) REFERENCES candidate_events(id, workspace_id),
  FOREIGN KEY (previous_commitment_id, workspace_id) REFERENCES commitments(id, workspace_id),
  FOREIGN KEY (selected_commitment_id, workspace_id) REFERENCES commitments(id, workspace_id)
);
CREATE INDEX match_decisions_candidate_idx ON match_decisions(candidate_id, decided_at DESC);
