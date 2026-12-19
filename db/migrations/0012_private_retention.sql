CREATE OR REPLACE FUNCTION protect_commitment_event_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND (
    EXISTS (SELECT 1 FROM demo_sessions WHERE workspace_id = OLD.workspace_id AND expires_at <= now())
    OR (
      current_user = pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid = TG_RELID))
      AND current_setting('commitmentos.private_retention_workspace', true) = OLD.workspace_id::text
    )
  ) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'review history is append-only' USING ERRCODE = 'P0001';
END;
$$;

CREATE OR REPLACE FUNCTION protect_candidate_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM demo_sessions WHERE workspace_id = OLD.workspace_id AND expires_at <= now())
       OR (
         current_user = pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid = TG_RELID))
         AND current_setting('commitmentos.private_retention_workspace', true) = OLD.workspace_id::text
       ) THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'candidate evidence cannot be deleted' USING ERRCODE = 'P0001';
  END IF;
  IF OLD.status <> 'pending' OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.quote IS DISTINCT FROM OLD.quote OR NEW.quote_start IS DISTINCT FROM OLD.quote_start
     OR NEW.quote_end IS DISTINCT FROM OLD.quote_end THEN
    RAISE EXCEPTION 'candidate evidence is immutable' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION protect_conversation_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.raw_content IS DISTINCT FROM OLD.raw_content
     OR NEW.display_text IS DISTINCT FROM OLD.display_text
     OR NEW.content_hash IS DISTINCT FROM OLD.content_hash
     OR NEW.source_type IS DISTINCT FROM OLD.source_type
     OR NEW.imported_at IS DISTINCT FROM OLD.imported_at
     OR (OLD.status = 'processed' AND NEW.status IS DISTINCT FROM OLD.status)
     OR (OLD.status <> 'pending' AND (
       NEW.title IS DISTINCT FROM OLD.title OR NEW.project IS DISTINCT FROM OLD.project
       OR NEW.participants IS DISTINCT FROM OLD.participants OR NEW.conversation_at IS DISTINCT FROM OLD.conversation_at
       OR NEW.timezone IS DISTINCT FROM OLD.timezone
     )) THEN
    RAISE EXCEPTION 'conversation source is immutable' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION cleanup_private_workspace_if_expired(target_workspace uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE first_import timestamptz;
BEGIN
  PERFORM 1 FROM workspaces WHERE id = target_workspace FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM demo_sessions WHERE workspace_id = target_workspace) THEN RETURN false; END IF;
  SELECT min(imported_at) INTO first_import FROM conversations WHERE workspace_id = target_workspace;
  IF first_import IS NULL OR first_import > now() - interval '30 days' THEN RETURN false; END IF;
  PERFORM set_config('commitmentos.private_retention_workspace', target_workspace::text, true);
  DELETE FROM digest_runs WHERE workspace_id = target_workspace;
  DELETE FROM commitment_events WHERE workspace_id = target_workspace;
  DELETE FROM candidate_review_decisions WHERE workspace_id = target_workspace;
  DELETE FROM match_decisions WHERE workspace_id = target_workspace;
  DELETE FROM extraction_runs WHERE workspace_id = target_workspace;
  DELETE FROM conversation_metadata_audit WHERE workspace_id = target_workspace;
  DELETE FROM candidate_events WHERE workspace_id = target_workspace;
  DELETE FROM conversations WHERE workspace_id = target_workspace;
  DELETE FROM commitments WHERE workspace_id = target_workspace;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION cleanup_private_workspace_if_expired(uuid) FROM PUBLIC;
