CREATE FUNCTION protect_commitment_event_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (
    SELECT 1 FROM demo_sessions WHERE workspace_id = OLD.workspace_id AND expires_at <= now()
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'commitment event history is append-only' USING ERRCODE = 'P0001';
END;
$$;

CREATE TRIGGER commitment_events_append_only
BEFORE UPDATE OR DELETE ON commitment_events
FOR EACH ROW EXECUTE FUNCTION protect_commitment_event_history();
