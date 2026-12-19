import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { ConversationRepository } from "../../src/features/conversations/repository";
import { prepareImport } from "../../src/features/conversations/schema";
import { processConversation } from "../../src/features/extraction/service";
import { reviewCandidate } from "../../src/features/ledger/service";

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

it("holds unsupported live attributes and audits confirmation of supported fields", async () => {
  const unsupportedText = "Client: No deadline was agreed.";
  const unsupportedImport = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(0), unsupportedText));
  const provider = {
    name: "test-model", model: "stub",
    extract: async (source: { displayText: string }) => ({ events: [{
      kind: "new_commitment", title: "Analysis", owner: "Invented", recipient: "Unknown", dueDate: "2030-01-01",
      quote: source.displayText, quoteStart: 0, quoteEnd: source.displayText.length,
    }] }),
  };
  const unsupported = (await processConversation(db, workspaceId, unsupportedImport.conversation.id, "live", provider)).candidates[0];
  expect(unsupported).toMatchObject({ owner_name: null, recipient_name: null, due_date: null });
  await expect(reviewCandidate(db, workspaceId, unsupported.id, "approve")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

  const supportedText = "Consultant: I will deliver the analysis to Client by 2026-12-11.";
  const supportedImport = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(0), supportedText));
  const supportedProvider = { ...provider, extract: async (source: { displayText: string }) => ({ events: [{
    kind: "new_commitment", title: "Analysis", owner: "Consultant", recipient: "Client", dueDate: "2026-12-11",
    quote: source.displayText, quoteStart: 0, quoteEnd: source.displayText.length,
  }] }) };
  const supported = (await processConversation(db, workspaceId, supportedImport.conversation.id, "live", supportedProvider)).candidates[0];
  await expect(reviewCandidate(db, workspaceId, supported.id, "approve")).rejects.toMatchObject({ code: "SOURCE_FIELD_CONFIRMATION_REQUIRED" });
  await reviewCandidate(db, workspaceId, supported.id, "approve", "operator", false, true);
  const audit = await db.query("SELECT next_value FROM candidate_review_decisions WHERE candidate_id=$1", [supported.id]);
  expect(audit.rows[0].next_value).toEqual({ sourceFieldsConfirmed: true });
});
