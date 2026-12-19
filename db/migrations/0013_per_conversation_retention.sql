CREATE OR REPLACE FUNCTION protect_conversation_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.raw_content IS DISTINCT FROM OLD.raw_content
     OR NEW.display_text IS DISTINCT FROM OLD.display_text
     OR NEW.content_hash IS DISTINCT FROM OLD.content_hash
     OR NEW.source_type IS DISTINCT FROM OLD.source_type
     OR NEW.imported_at IS DISTINCT FROM OLD.imported_at
     OR (OLD.status = 'processed' AND NEW.status IS DISTINCT FROM OLD.status AND NOT (
       NEW.status = 'pending'
       AND current_user = pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid = TG_RELID))
       AND COALESCE(current_setting('commitmentos.private_retention_workspace', true) = OLD.workspace_id::text, false)
     ))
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

CREATE OR REPLACE FUNCTION cleanup_private_workspace_if_expired(target_workspace uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  expired_conversations uuid[];
  affected_commitments uuid[];
  affected_candidates uuid[];
  newer_conversations_to_reprocess uuid[];
BEGIN
  -- Serialize cleanup without blocking foreign-key checks in an in-flight review.
  PERFORM 1 FROM workspaces WHERE id = target_workspace FOR NO KEY UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM demo_sessions WHERE workspace_id = target_workspace) THEN RETURN false; END IF;

  -- Block concurrent processing and review while the dependency set is selected.
  PERFORM 1 FROM conversations WHERE workspace_id = target_workspace ORDER BY id FOR NO KEY UPDATE;
  PERFORM 1 FROM candidate_events WHERE workspace_id = target_workspace ORDER BY id FOR UPDATE;

  SELECT COALESCE(array_agg(id), '{}'::uuid[]) INTO expired_conversations
  FROM conversations WHERE workspace_id = target_workspace AND imported_at <= now() - interval '30 days';
  IF cardinality(expired_conversations) = 0 THEN RETURN false; END IF;

  SELECT COALESCE(array_agg(DISTINCT id), '{}'::uuid[]) INTO affected_commitments FROM (
    SELECT commitment_id AS id FROM commitment_events
    WHERE workspace_id = target_workspace AND conversation_id = ANY(expired_conversations)
    UNION
    SELECT linked_commitment_id AS id FROM candidate_events
    WHERE workspace_id = target_workspace AND conversation_id = ANY(expired_conversations)
  ) linked WHERE id IS NOT NULL;

  SELECT COALESCE(array_agg(DISTINCT ce.id), '{}'::uuid[]) INTO affected_candidates
  FROM candidate_events ce
  WHERE ce.workspace_id = target_workspace AND (
    ce.conversation_id = ANY(expired_conversations)
    OR ce.linked_commitment_id = ANY(affected_commitments)
    OR EXISTS (SELECT 1 FROM commitment_events e
               WHERE e.workspace_id = target_workspace AND e.candidate_id = ce.id
                 AND e.commitment_id = ANY(affected_commitments))
  );

  SELECT COALESCE(array_agg(DISTINCT ce.conversation_id), '{}'::uuid[]) INTO newer_conversations_to_reprocess
  FROM candidate_events ce
  WHERE ce.workspace_id = target_workspace AND ce.id = ANY(affected_candidates)
    AND ce.conversation_id <> ALL(expired_conversations);

  PERFORM set_config('commitmentos.private_retention_workspace', target_workspace::text, true);
  DELETE FROM digest_runs d WHERE d.workspace_id = target_workspace AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(d.items) item
    JOIN unnest(affected_commitments) AS ac(id) ON item->>'commitmentId' = ac.id::text
  );
  DELETE FROM commitment_events WHERE workspace_id = target_workspace AND commitment_id = ANY(affected_commitments);
  DELETE FROM candidate_review_decisions WHERE workspace_id = target_workspace AND candidate_id = ANY(affected_candidates);
  DELETE FROM match_decisions WHERE workspace_id = target_workspace AND (
    candidate_id = ANY(affected_candidates) OR previous_commitment_id = ANY(affected_commitments)
    OR selected_commitment_id = ANY(affected_commitments));
  DELETE FROM extraction_runs WHERE workspace_id = target_workspace AND conversation_id = ANY(expired_conversations);
  DELETE FROM conversation_metadata_audit WHERE workspace_id = target_workspace AND conversation_id = ANY(expired_conversations);
  DELETE FROM candidate_events WHERE workspace_id = target_workspace AND id = ANY(affected_candidates);
  DELETE FROM conversations WHERE workspace_id = target_workspace AND id = ANY(expired_conversations);
  DELETE FROM commitments WHERE workspace_id = target_workspace AND id = ANY(affected_commitments);
  UPDATE conversations SET status = 'pending', updated_at = now()
  WHERE workspace_id = target_workspace AND id = ANY(newer_conversations_to_reprocess) AND status = 'processed';
  RETURN true;
END;
$$;

COMMENT ON FUNCTION cleanup_private_workspace_if_expired(uuid) IS
  'Expires private conversations after 30 days; dependent commitment chains are removed and newer sources needing extraction are reset to pending.';
REVOKE ALL ON FUNCTION cleanup_private_workspace_if_expired(uuid) FROM PUBLIC;
