ALTER FUNCTION cleanup_expired_demo_workspaces(integer) SECURITY DEFINER;
ALTER FUNCTION cleanup_expired_demo_workspaces(integer) SET search_path = public, pg_temp;
REVOKE ALL ON FUNCTION cleanup_expired_demo_workspaces(integer) FROM PUBLIC;
