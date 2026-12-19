import { createHash } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { processConversation } from "../../src/features/extraction/service";
import { reviewCandidate } from "../../src/features/ledger/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
beforeAll(() => { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required"); });
afterAll(async () => { await db.end(); });

it("purges an expired private history together while preserving its workspace ID", async () => {
  const workspaceId = crypto.randomUUID();
  const metadata = demoMetadata(0);
  const source = demoFixtures[0].content;
  await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Private retention test','Asia/Kolkata')", [workspaceId]);
  const inserted = await db.query(
    `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash,imported_at)
     VALUES ($1,'chat',$2,$3,$4::jsonb,$5,$6,$7,$7,$8,now()-interval '31 days') RETURNING id`,
    [workspaceId, metadata.title, metadata.project, JSON.stringify(metadata.participants), metadata.conversationAt, metadata.timezone, source, createHash("sha256").update(source).digest("hex")],
  );
  const candidate = (await processConversation(db, workspaceId, inserted.rows[0].id, "demo")).candidates[0];
  await reviewCandidate(db, workspaceId, candidate.id, "approve");
  expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged).toBe(true);
  for (const table of ["conversations", "candidate_events", "commitments", "commitment_events", "candidate_review_decisions"]) {
    expect((await db.query(`SELECT count(*)::int AS count FROM ${table} WHERE workspace_id=$1`, [workspaceId])).rows[0].count).toBe(0);
  }
  expect((await db.query("SELECT count(*)::int AS count FROM workspaces WHERE id=$1", [workspaceId])).rows[0].count).toBe(1);
  expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged).toBe(false);
});

it("does not purge a recent private workspace", async () => {
  const workspaceId = crypto.randomUUID();
  await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Recent retention test','UTC')", [workspaceId]);
  await db.query(
    `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash)
     VALUES ($1,'chat','Recent','Recent','[]'::jsonb,now(),'UTC','hello','hello',$2)`,
    [workspaceId, createHash("sha256").update("hello").digest("hex")],
  );
  expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged).toBe(false);
  expect((await db.query("SELECT count(*)::int AS count FROM conversations WHERE workspace_id=$1", [workspaceId])).rows[0].count).toBe(1);
});
