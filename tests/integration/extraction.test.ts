import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { ConversationRepository } from "../../src/features/conversations/repository";
import { prepareImport } from "../../src/features/conversations/schema";
import { processConversation } from "../../src/features/extraction/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const workspaceId = crypto.randomUUID();

beforeAll(() => { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required"); });
afterAll(async () => { await db.end(); });

it("processes an exact demo fixture once and persists evidence-backed candidates", async () => {
  const fixture = demoFixtures[0];
  const imported = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(0), fixture.content));
  const first = await processConversation(db, workspaceId, imported.conversation.id, "demo");
  expect(first.alreadyProcessed).toBe(false);
  expect(first.candidates).toHaveLength(1);
  expect(first.candidates[0].quote).toContain("I will share the final pricing analysis");
  const second = await processConversation(db, workspaceId, imported.conversation.id, "demo");
  expect(second.alreadyProcessed).toBe(true);
  expect(second.candidates).toHaveLength(1);
  const runs = await db.query("SELECT count(*)::int AS count FROM extraction_runs WHERE conversation_id = $1", [imported.conversation.id]);
  expect(runs.rows[0].count).toBe(1);
});

it("fails closed on unrecognized demo text and records a failed run", async () => {
  const imported = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(0), `Synthetic but not a fixture ${crypto.randomUUID()}`));
  await expect(processConversation(db, workspaceId, imported.conversation.id, "demo")).rejects.toMatchObject({ code: "NOT_DEMO_FIXTURE" });
  const row = await db.query("SELECT status FROM conversations WHERE id = $1", [imported.conversation.id]);
  expect(row.rows[0].status).toBe("failed");
  const runs = await db.query("SELECT status, error_code FROM extraction_runs WHERE conversation_id = $1", [imported.conversation.id]);
  expect(runs.rows[0]).toMatchObject({ status: "failed", error_code: "NOT_DEMO_FIXTURE" });
});
