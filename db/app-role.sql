DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'commitmentos_app') THEN
    CREATE ROLE commitmentos_app NOLOGIN;
  END IF;
END;
$$;

DO $$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO commitmentos_app', current_database());
END;
$$;

GRANT USAGE ON SCHEMA public TO commitmentos_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT ON workspaces, conversation_metadata_audit, extraction_runs,
  match_decisions, commitment_events, candidate_review_decisions, digest_runs TO commitmentos_app;
GRANT SELECT, INSERT, UPDATE ON conversations, candidate_events, commitments,
  demo_sessions TO commitmentos_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO commitmentos_app;
GRANT EXECUTE ON FUNCTION cleanup_expired_demo_workspaces(integer) TO commitmentos_app;
GRANT EXECUTE ON FUNCTION cleanup_private_workspace_if_expired(uuid) TO commitmentos_app;
