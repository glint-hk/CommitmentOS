import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { demoFixtures, demoMetadata } from "../../src/demo/fixtures";
import { ConversationRepository } from "../../src/features/conversations/repository";
import { prepareImport } from "../../src/features/conversations/schema";
import { processConversation } from "../../src/features/extraction/service";
import { editCandidate, getCommitment, rebuildCommitment, reviewCandidate } from "../../src/features/ledger/service";
import { setCandidateLink } from "../../src/features/reconciliation/service";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const workspaceId = crypto.randomUUID();

beforeAll(() => { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required"); });
afterAll(async () => { await db.end(); });

async function load(index: number) {
  const imported = await new ConversationRepository(db).import(workspaceId, prepareImport(demoMetadata(index), demoFixtures[index].content));
  return (await processConversation(db, workspaceId, imported.conversation.id, "demo")).candidates;
}

it("replays the five-conversation history without silently accepting proposals or requests", async () => {
  const first = await load(0);
  const created = await reviewCandidate(db, workspaceId, first[0].id, "approve");
  const id = created.commitmentId!;
  expect(created.state).toMatchObject({ status: "active", originalDueDate: "2026-12-11", currentDueDate: "2026-12-11" });
  expect((await reviewCandidate(db, workspaceId, first[0].id, "approve")).alreadyReviewed).toBe(true);

  const second = await load(1);
  await setCandidateLink(db, workspaceId, second[0].id, id);
  const proposed = await reviewCandidate(db, workspaceId, second[0].id, "approve");
  expect(proposed.state).toMatchObject({ currentDueDate: "2026-12-11", proposedDueDate: "2026-12-14" });

  const third = await load(2);
  await setCandidateLink(db, workspaceId, third[0].id, id);
  const accepted = await reviewCandidate(db, workspaceId, third[0].id, "approve");
  expect(accepted.state).toMatchObject({ originalDueDate: "2026-12-11", currentDueDate: "2026-12-14", proposedDueDate: null });
  await expect(reviewCandidate(db, workspaceId, third[1].id, "approve")).rejects.toMatchObject({ code: "REQUEST_NOT_PROMISE" });
  await reviewCandidate(db, workspaceId, third[1].id, "reject");

  const fourth = await load(3);
  await setCandidateLink(db, workspaceId, fourth[0].id, id);
  expect((await reviewCandidate(db, workspaceId, fourth[0].id, "approve")).state?.status).toBe("reported_complete");

  const fifth = await load(4);
  await setCandidateLink(db, workspaceId, fifth[0].id, id);
  expect((await reviewCandidate(db, workspaceId, fifth[0].id, "approve")).state?.status).toBe("closed");
  const detail = await getCommitment(db, workspaceId, id);
  expect(detail.events.map((event) => event.type)).toEqual(["CREATED", "DEADLINE_PROPOSED", "DEADLINE_ACCEPTED", "COMPLETION_REPORTED", "COMPLETION_ACCEPTED"]);
  expect(detail.events.every((event) => event.display_text.slice(event.quote_start, event.quote_end) === event.evidence_quote)).toBe(true);
  expect(detail.commitment.original_due_date).toBe("2026-12-11");
  expect(detail.commitment.current_due_date).toBe("2026-12-14");
  expect(detail.commitment.status).toBe("closed");

  await db.query("UPDATE commitments SET current_due_date='2026-12-20' WHERE id=$1 AND workspace_id=$2", [id, workspaceId]);
  expect((await rebuildCommitment(db, workspaceId, id)).currentDueDate).toBe("2026-12-14");
  expect((await getCommitment(db, workspaceId, id)).commitment.current_due_date).toBe("2026-12-14");
});

it("leaves an out-of-order acceptance pending when its proposal is missing", async () => {
  const other = crypto.randomUUID();
  const imported = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(2), demoFixtures[2].content));
  const candidates = (await processConversation(db, other, imported.conversation.id, "demo")).candidates;
  await expect(reviewCandidate(db, other, candidates[0].id, "approve")).rejects.toMatchObject({ code: "MATCH_REQUIRED" });
  const first = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(0), demoFixtures[0].content));
  const firstCandidate = (await processConversation(db, other, first.conversation.id, "demo")).candidates[0];
  const created = await reviewCandidate(db, other, firstCandidate.id, "approve");
  await setCandidateLink(db, other, candidates[0].id, created.commitmentId!);
  await expect(reviewCandidate(db, other, candidates[0].id, "approve")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  const status = await db.query("SELECT status FROM candidate_events WHERE id=$1", [candidates[0].id]);
  expect(status.rows[0].status).toBe("pending");
  const second = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(1), demoFixtures[1].content));
  const proposal = (await processConversation(db, other, second.conversation.id, "demo")).candidates[0];
  await setCandidateLink(db, other, proposal.id, created.commitmentId!);
  await reviewCandidate(db, other, proposal.id, "approve");
  expect((await reviewCandidate(db, other, candidates[0].id, "approve")).state?.currentDueDate).toBe("2026-12-14");
});

it("audits a human edit before accepting a candidate", async () => {
  const other = crypto.randomUUID();
  const imported = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(0), demoFixtures[0].content));
  const candidate = (await processConversation(db, other, imported.conversation.id, "demo")).candidates[0];
  const edit = await editCandidate(db, other, candidate.id, { title: "Reviewed pricing analysis" });
  expect(edit.changed).toBe(true);
  const result = await reviewCandidate(db, other, candidate.id, "approve");
  expect(result.state?.title).toBe("Reviewed pricing analysis");
  const audit = await db.query("SELECT action FROM candidate_review_decisions WHERE candidate_id=$1", [candidate.id]);
  expect(audit.rows.map((row) => row.action).sort()).toEqual(["approved", "edited"]);
});

it("does not record a consultant statement as recipient acceptance", async () => {
  const other = crypto.randomUUID();
  const first = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(0), demoFixtures[0].content));
  const createdCandidate = (await processConversation(db, other, first.conversation.id, "demo")).candidates[0];
  const created = await reviewCandidate(db, other, createdCandidate.id, "approve");
  const second = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(1), demoFixtures[1].content));
  const proposal = (await processConversation(db, other, second.conversation.id, "demo")).candidates[0];
  await setCandidateLink(db, other, proposal.id, created.commitmentId!);
  await reviewCandidate(db, other, proposal.id, "approve");

  const source = "Consultant: Monday is fine.";
  const imported = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(2), source));
  const forged = await db.query(
    `INSERT INTO candidate_events (workspace_id,conversation_id,event_index,kind,title,owner_name,recipient_name,due_date,quote,quote_start,quote_end,linked_commitment_id)
     VALUES ($1,$2,0,'revision_accepted','Final pricing analysis','Consultant','Client','2026-12-14','Monday is fine.',12,27,$3) RETURNING id`,
    [other, imported.conversation.id, created.commitmentId],
  );
  await expect(reviewCandidate(db, other, forged.rows[0].id, "approve", "operator", true)).rejects.toMatchObject({ code: "RECIPIENT_MISMATCH" });
  const detail = await getCommitment(db, other, created.commitmentId!);
  expect(detail.commitment.current_due_date).toBe("2026-12-11");
  expect(detail.events.map((event) => event.type)).toEqual(["CREATED", "DEADLINE_PROPOSED"]);
  expect((await db.query("SELECT status FROM candidate_events WHERE id=$1", [forged.rows[0].id])).rows[0].status).toBe("pending");

  const ambiguousSource = "Monday is fine.";
  const ambiguousConversation = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(2), ambiguousSource));
  const ambiguous = await db.query(
    `INSERT INTO candidate_events (workspace_id,conversation_id,event_index,kind,title,owner_name,recipient_name,due_date,quote,quote_start,quote_end,linked_commitment_id)
     VALUES ($1,$2,0,'revision_accepted','Final pricing analysis','Consultant','Client','2026-12-14',$3,0,15,$4) RETURNING id`,
    [other, ambiguousConversation.conversation.id, ambiguousSource, created.commitmentId],
  );
  await expect(reviewCandidate(db, other, ambiguous.rows[0].id, "approve")).rejects.toMatchObject({ code: "RECIPIENT_CONFIRMATION_REQUIRED" });
  expect((await reviewCandidate(db, other, ambiguous.rows[0].id, "approve", "operator", true)).state?.currentDueDate).toBe("2026-12-14");
  const decisions = await db.query("SELECT next_value FROM candidate_review_decisions WHERE candidate_id=$1", [ambiguous.rows[0].id]);
  expect(decisions.rows[0].next_value).toEqual({ recipientAttribution: "human_confirmed" });
});

it("rejects database mutation of accepted history and supporting evidence", async () => {
  const other = crypto.randomUUID();
  const imported = await new ConversationRepository(db).import(other, prepareImport(demoMetadata(0), demoFixtures[0].content));
  const candidate = (await processConversation(db, other, imported.conversation.id, "demo")).candidates[0];
  await reviewCandidate(db, other, candidate.id, "approve");
  const event = await db.query("SELECT id,evidence_quote FROM commitment_events WHERE candidate_id=$1", [candidate.id]);
  const decision = await db.query("SELECT id FROM candidate_review_decisions WHERE candidate_id=$1", [candidate.id]);
  const client = await db.connect();
  try {
    const blocked = async (sql: string, id: string) => {
      await client.query("BEGIN");
      await expect(client.query(sql, [id])).rejects.toMatchObject({ code: "P0001" });
      await client.query("ROLLBACK");
    };
    await blocked("UPDATE commitment_events SET evidence_quote='tampered' WHERE id=$1", event.rows[0].id);
    await blocked("DELETE FROM commitment_events WHERE id=$1", event.rows[0].id);
    await blocked("UPDATE conversations SET display_text='tampered' WHERE id=$1", imported.conversation.id);
    await blocked("UPDATE conversations SET project='tampered' WHERE id=$1", imported.conversation.id);
    await blocked("UPDATE conversations SET status='pending' WHERE id=$1", imported.conversation.id);
    await blocked("UPDATE candidate_events SET title='tampered' WHERE id=$1", candidate.id);
    await blocked("UPDATE candidate_review_decisions SET actor='tampered' WHERE id=$1", decision.rows[0].id);
  } finally { client.release(); }
  expect((await db.query("SELECT evidence_quote FROM commitment_events WHERE id=$1", [event.rows[0].id])).rows[0].evidence_quote).toBe(event.rows[0].evidence_quote);
});
