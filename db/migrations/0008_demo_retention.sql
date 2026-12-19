CREATE FUNCTION cleanup_expired_demo_workspaces(batch_size integer) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  expired record;
  removed integer := 0;
BEGIN
  IF batch_size IS NULL OR batch_size < 1 OR batch_size > 500 THEN
    RAISE EXCEPTION 'batch_size must be between 1 and 500' USING ERRCODE = '22023';
  END IF;
  FOR expired IN
    SELECT workspace_id FROM demo_sessions WHERE expires_at <= now()
    ORDER BY expires_at LIMIT batch_size FOR UPDATE SKIP LOCKED
  LOOP
    DELETE FROM digest_runs WHERE workspace_id = expired.workspace_id;
    DELETE FROM commitment_events WHERE workspace_id = expired.workspace_id;
    DELETE FROM candidate_review_decisions WHERE workspace_id = expired.workspace_id;
    DELETE FROM match_decisions WHERE workspace_id = expired.workspace_id;
    DELETE FROM extraction_runs WHERE workspace_id = expired.workspace_id;
    DELETE FROM conversation_metadata_audit WHERE workspace_id = expired.workspace_id;
    DELETE FROM candidate_events WHERE workspace_id = expired.workspace_id;
    DELETE FROM conversations WHERE workspace_id = expired.workspace_id;
    DELETE FROM commitments WHERE workspace_id = expired.workspace_id;
    DELETE FROM demo_sessions WHERE workspace_id = expired.workspace_id;
    DELETE FROM workspaces WHERE id = expired.workspace_id;
    removed := removed + 1;
  END LOOP;
  RETURN removed;
END;
$$;
