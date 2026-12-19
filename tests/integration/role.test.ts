import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL });
beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  await db.connect();
  await db.query("BEGIN");
  try {
    await db.query(readFileSync("db/app-role.sql", "utf8"));
    await db.query("COMMIT");
  } catch (error) { await db.query("ROLLBACK"); throw error; }
});
afterAll(async () => { await db.end(); });

it("lets the application role insert data and run cleanup without owning history", async () => {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE commitmentos_app");
    expect((await db.query("SELECT current_user AS role")).rows[0].role).toBe("commitmentos_app");
    await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Role test','UTC')", [crypto.randomUUID()]);
    expect((await db.query("SELECT cleanup_expired_demo_workspaces(1) AS removed")).rows[0].removed).toBeGreaterThanOrEqual(0);
  } finally { await db.query("ROLLBACK"); }

  for (const sql of ["DELETE FROM commitment_events WHERE false", "CREATE TABLE app_role_should_not_create (id integer)"]) {
    await db.query("BEGIN");
    try {
      await db.query("SET LOCAL ROLE commitmentos_app");
      await expect(db.query(sql)).rejects.toMatchObject({ code: "42501" });
    } finally { await db.query("ROLLBACK"); }
  }
});

it("lets the restricted application role remove an expired demo workspace", async () => {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE commitmentos_app");
    const workspaceId = crypto.randomUUID();
    await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Expired role test','UTC')", [workspaceId]);
    await db.query(
      `INSERT INTO demo_sessions (workspace_id,token_hash,expires_at)
       VALUES ($1,$2,now() - interval '100 years')`,
      [workspaceId, "f".repeat(64)],
    );
    expect((await db.query("SELECT cleanup_expired_demo_workspaces(1) AS removed")).rows[0].removed).toBe(1);
    expect((await db.query("SELECT count(*)::int AS count FROM workspaces WHERE id=$1", [workspaceId])).rows[0].count).toBe(0);
  } finally { await db.query("ROLLBACK"); }
});

it("does not let the application role impersonate retention to reset processed source", async () => {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE commitmentos_app");
    const workspaceId = crypto.randomUUID();
    await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Retention guard test','UTC')", [workspaceId]);
    const conversationId = (await db.query(
      `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash,status)
       VALUES ($1,'chat','Source','Project','[]'::jsonb,now(),'UTC','Source text','Source text',$2,'processed') RETURNING id`,
      [workspaceId, "e".repeat(64)],
    )).rows[0].id as string;
    await db.query("SELECT set_config('commitmentos.private_retention_workspace',$1,true)", [workspaceId]);
    await expect(db.query("UPDATE conversations SET status='pending' WHERE id=$1", [conversationId])).rejects.toMatchObject({ code: "P0001" });
  } finally { await db.query("ROLLBACK"); }
});

it("lets the restricted application role expire old private sources while keeping recent ones", async () => {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE commitmentos_app");
    const workspaceId = crypto.randomUUID();
    await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Private role test','UTC')", [workspaceId]);
    await db.query(
      `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash,imported_at)
       VALUES ($1,'chat','Old','Project','[]'::jsonb,now(),'UTC','Old text','Old text',$2,now()-interval '31 days'),
              ($1,'chat','New','Project','[]'::jsonb,now(),'UTC','New text','New text',$3,now())`,
      [workspaceId, "1".repeat(64), "2".repeat(64)],
    );
    expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS cleaned", [workspaceId])).rows[0].cleaned).toBe(true);
    expect((await db.query("SELECT title FROM conversations WHERE workspace_id=$1", [workspaceId])).rows).toMatchObject([{ title: "New" }]);
  } finally { await db.query("ROLLBACK"); }
});
