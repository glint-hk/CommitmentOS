CREATE TABLE workspaces (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  timezone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  source_type text NOT NULL CHECK (source_type IN ('transcript', 'email', 'chat', 'whatsapp', 'json')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  project text NOT NULL CHECK (char_length(project) BETWEEN 1 AND 200),
  participants jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(participants) = 'array'),
  conversation_at timestamptz NOT NULL,
  timezone text NOT NULL,
  raw_content text NOT NULL CHECK (char_length(raw_content) > 0),
  display_text text NOT NULL CHECK (char_length(display_text) > 0),
  content_hash char(64) NOT NULL CHECK (content_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'processed', 'failed')),
  imported_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, content_hash),
  UNIQUE (id, workspace_id)
);
CREATE INDEX conversations_workspace_imported_idx ON conversations (workspace_id, imported_at DESC);

CREATE TABLE conversation_metadata_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  actor text NOT NULL,
  old_metadata jsonb NOT NULL,
  new_metadata jsonb NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (conversation_id, workspace_id) REFERENCES conversations (id, workspace_id)
);
CREATE INDEX conversation_metadata_audit_conversation_idx ON conversation_metadata_audit (conversation_id, changed_at DESC);
