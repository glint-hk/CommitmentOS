CREATE FUNCTION protect_conversation_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.raw_content IS DISTINCT FROM OLD.raw_content
     OR NEW.display_text IS DISTINCT FROM OLD.display_text
     OR NEW.content_hash IS DISTINCT FROM OLD.content_hash
     OR NEW.source_type IS DISTINCT FROM OLD.source_type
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

CREATE TRIGGER conversations_source_immutable
BEFORE UPDATE ON conversations
FOR EACH ROW EXECUTE FUNCTION protect_conversation_source();

CREATE FUNCTION protect_candidate_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM demo_sessions WHERE workspace_id = OLD.workspace_id AND expires_at <= now()) THEN RETURN OLD; END IF;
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

CREATE TRIGGER candidate_events_evidence_immutable
BEFORE UPDATE OR DELETE ON candidate_events
FOR EACH ROW EXECUTE FUNCTION protect_candidate_evidence();

CREATE TRIGGER candidate_review_decisions_append_only
BEFORE UPDATE OR DELETE ON candidate_review_decisions
FOR EACH ROW EXECUTE FUNCTION protect_commitment_event_history();

CREATE TRIGGER match_decisions_append_only
BEFORE UPDATE OR DELETE ON match_decisions
FOR EACH ROW EXECUTE FUNCTION protect_commitment_event_history();
