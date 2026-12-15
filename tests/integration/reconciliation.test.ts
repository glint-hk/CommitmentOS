import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { ConversationRepository } from "../../src/features/conversations/repository";
import { prepareImport } from "../../src/features/conversations/schema";
import { processConversation } from "../../src/features/extraction/service";
import { getMatchSuggestions, setCandidateLink } from "../../src/features/reconciliation/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const workspaceId = crypto.randomUUID();
let candidateId: string;
let commitmentId: string;

beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const imported = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(1), demoFixtures[1].content));
  const processed = await processConversation(db, workspaceId, imported.conversation.id, "demo");
  candidateId = processed.candidates[0].id;
  const result = await db.query(
    "INSERT INTO commitments (workspace_id, project, title, owner_name, recipient_name, original_due_date, current_due_date, status) VALUES ($1,$2,$3,$4,$5,$6,$6,'active') RETURNING id",
    [workspaceId, "Synthetic consulting engagement", "Final pricing analysis", "Consultant", "Client", "2026-12-11"],
  );
  commitmentId = result.rows[0].id;
});
afterAll(async () => { await db.end(); });

it("suggests an existing same-workspace commitment and records manual link/unlink", async () => {
  const suggestions = await getMatchSuggestions(db, workspaceId, candidateId);
  expect(suggestions.suggestions[0]).toMatchObject({ commitmentId, score: 100 });
  expect(await setCandidateLink(db, workspaceId, candidateId, commitmentId)).toMatchObject({ changed: true, linkedCommitmentId: commitmentId });
  expect(await setCandidateLink(db, workspaceId, candidateId, commitmentId)).toMatchObject({ changed: false });
  expect(await setCandidateLink(db, workspaceId, candidateId, null)).toMatchObject({ changed: true, linkedCommitmentId: null });
  const audit = await db.query("SELECT count(*)::int AS count FROM match_decisions WHERE candidate_id = $1", [candidateId]);
  expect(audit.rows[0].count).toBe(2);
});

it("rejects linking to another workspace's commitment", async () => {
  const otherWorkspace = crypto.randomUUID();
  await db.query("INSERT INTO workspaces (id, name, timezone) VALUES ($1,'Other','UTC')", [otherWorkspace]);
  const other = await db.query("INSERT INTO commitments (workspace_id, project, title, status) VALUES ($1,'Synthetic consulting engagement','Final pricing analysis','active') RETURNING id", [otherWorkspace]);
  await expect(setCandidateLink(db, workspaceId, candidateId, other.rows[0].id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  const suggestions = await getMatchSuggestions(db, workspaceId, candidateId);
  expect(suggestions.suggestions.some((item) => item.commitmentId === other.rows[0].id)).toBe(false);
});
