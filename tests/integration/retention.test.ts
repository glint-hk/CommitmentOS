import { createHash } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { processConversation } from "../../src/features/extraction/service";
import { reviewCandidate } from "../../src/features/ledger/service";
import { setCandidateLink } from "../../src/features/reconciliation/service";
import { runDigest } from "../../src/features/digest/service";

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

it("expires old sources without deleting newer imports or leaving broken commitment history", async () => {
  const workspaceId = crypto.randomUUID();
  await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Mixed-age retention test','Asia/Kolkata')", [workspaceId]);
  const insert = async (index: number, old = false) => {
    const metadata = demoMetadata(index);
    const source = demoFixtures[index].content;
    const result = await db.query(
      `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash,imported_at)
       VALUES ($1,'chat',$2,$3,$4::jsonb,$5,$6,$7,$7,$8,now() - $9::interval) RETURNING id`,
      [workspaceId, metadata.title, metadata.project, JSON.stringify(metadata.participants), metadata.conversationAt,
        metadata.timezone, source, createHash("sha256").update(source).digest("hex"), old ? "31 days" : "0 days"],
    );
    return result.rows[0].id as string;
  };

  const oldId = await insert(0, true);
  const created = (await processConversation(db, workspaceId, oldId, "demo")).candidates[0];
  const commitmentId = (await reviewCandidate(db, workspaceId, created.id, "approve")).commitmentId;
  const newerLinkedId = await insert(1);
  const revision = (await processConversation(db, workspaceId, newerLinkedId, "demo")).candidates[0];
  await setCandidateLink(db, workspaceId, revision.id, commitmentId);
  await reviewCandidate(db, workspaceId, revision.id, "approve");
  const newerIndependentId = await insert(4);
  const independent = (await processConversation(db, workspaceId, newerIndependentId, "demo")).candidates[0];
  const independentSource = "Consultant: I will deliver the operations memo by Friday.\nClient: Agreed.";
  const approvedSourceId = (await db.query(
    `INSERT INTO conversations (workspace_id,source_type,title,project,participants,conversation_at,timezone,raw_content,display_text,content_hash)
     VALUES ($1,'chat','Operations memo',$2,'["Consultant","Client"]'::jsonb,$3,'Asia/Kolkata',$4,$4,$5) RETURNING id`,
    [workspaceId, demoMetadata(0).project, demoMetadata(0).conversationAt, independentSource,
      createHash("sha256").update(independentSource).digest("hex")],
  )).rows[0].id as string;
  const approvedCandidate = (await processConversation(db, workspaceId, approvedSourceId, "demo", {
    name: "retention-test", model: null,
    extract: async () => ({ events: [{ kind: "new_commitment", title: "Operations memo", owner: "Consultant", recipient: "Client",
      dueDate: "2026-12-11", quote: independentSource, quoteStart: 0, quoteEnd: independentSource.length }] }),
  })).candidates[0];
  const independentCommitmentId = (await reviewCandidate(db, workspaceId, approvedCandidate.id, "approve")).commitmentId;
  const impactedDigest = await runDigest(db, workspaceId, "2026-12-10", "retention test");
  const unaffectedDigestId = (await db.query(
    "INSERT INTO digest_runs (workspace_id,for_date,items,actor) VALUES ($1,'2026-12-01',$2::jsonb,'retention test') RETURNING id",
    [workspaceId, JSON.stringify([{ commitmentId: independentCommitmentId, title: "Operations memo", kind: "due_soon", dueDate: "2026-12-11" }])],
  )).rows[0].id as string;
  expect(impactedDigest.run.items.length).toBeGreaterThan(0);

  expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged).toBe(true);
  expect((await db.query("SELECT count(*)::int AS count FROM conversations WHERE id=$1", [oldId])).rows[0].count).toBe(0);
  const newer = await db.query("SELECT id,status,raw_content FROM conversations WHERE workspace_id=$1 ORDER BY imported_at", [workspaceId]);
  expect(newer.rows).toHaveLength(3);
  expect(newer.rows.find((row) => row.id === newerLinkedId)).toMatchObject({ status: "pending", raw_content: demoFixtures[1].content });
  expect(newer.rows.find((row) => row.id === newerIndependentId)).toMatchObject({ status: "processed", raw_content: demoFixtures[4].content });
  expect(newer.rows.find((row) => row.id === approvedSourceId)).toMatchObject({ status: "processed", raw_content: independentSource });
  expect((await db.query("SELECT count(*)::int AS count FROM commitments WHERE id=$1", [commitmentId])).rows[0].count).toBe(0);
  expect((await db.query("SELECT count(*)::int AS count FROM commitments WHERE id=$1", [independentCommitmentId])).rows[0].count).toBe(1);
  expect((await db.query("SELECT count(*)::int AS count FROM commitment_events WHERE workspace_id=$1", [workspaceId])).rows[0].count).toBe(1);
  expect((await db.query("SELECT id FROM candidate_events WHERE workspace_id=$1", [workspaceId])).rows.map((row) => row.id).sort()).toEqual([independent.id, approvedCandidate.id].sort());
  expect((await db.query("SELECT count(*)::int AS count FROM digest_runs WHERE id=$1", [impactedDigest.run.id])).rows[0].count).toBe(0);
  expect((await db.query("SELECT count(*)::int AS count FROM digest_runs WHERE id=$1", [unaffectedDigestId])).rows[0].count).toBe(1);
  const reprocessed = await processConversation(db, workspaceId, newerLinkedId, "demo");
  expect(reprocessed.alreadyProcessed).toBe(false);
  expect(reprocessed.candidates).toHaveLength(1);
  expect(reprocessed.candidates[0].status).toBe("pending");
  expect((await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged).toBe(false);
});
