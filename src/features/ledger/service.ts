import type pg from "pg";
import { isDeepStrictEqual } from "node:util";
import { AppError } from "@/server/http";
import { transition, type CommitmentState, type EventInput, type EventType } from "./domain";
import { verifyRecipientAttribution } from "./attribution";
import { sourceFieldConfirmationReason } from "@/features/extraction/types";

export async function editCandidate(db: pg.Pool, workspaceId: string, candidateId: string, changes: {
  title?: string; ownerName?: string | null; recipientName?: string | null; dueDate?: string | null;
}, actor = "operator") {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT title, owner_name, recipient_name, due_date::text AS due_date FROM candidate_events WHERE workspace_id=$1 AND id=$2 AND status='pending' FOR UPDATE", [workspaceId, candidateId]);
    if (!found.rows[0]) throw new AppError(404, "NOT_FOUND", "Pending candidate not found");
    const old = found.rows[0];
    const next = {
      title: changes.title ?? old.title,
      ownerName: changes.ownerName === undefined ? old.owner_name : changes.ownerName,
      recipientName: changes.recipientName === undefined ? old.recipient_name : changes.recipientName,
      dueDate: changes.dueDate === undefined ? old.due_date : changes.dueDate,
    };
    if (old.title === next.title && old.owner_name === next.ownerName && old.recipient_name === next.recipientName && old.due_date === next.dueDate) {
      await client.query("COMMIT"); return { changed: false, candidate: next };
    }
    await client.query("UPDATE candidate_events SET title=$3, owner_name=$4, recipient_name=$5, due_date=$6 WHERE workspace_id=$1 AND id=$2", [workspaceId, candidateId, next.title, next.ownerName, next.recipientName, next.dueDate]);
    await client.query(
      "INSERT INTO candidate_review_decisions (workspace_id,candidate_id,action,actor,previous_value,next_value) VALUES ($1,$2,'edited',$3,$4::jsonb,$5::jsonb)",
      [workspaceId, candidateId, actor, JSON.stringify({ title: old.title, ownerName: old.owner_name, recipientName: old.recipient_name, dueDate: old.due_date }), JSON.stringify(next)],
    );
    await client.query("COMMIT");
    return { changed: true, candidate: next };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

const eventType: Record<string, EventType> = {
  new_commitment: "CREATED", revision_proposed: "DEADLINE_PROPOSED", revision_accepted: "DEADLINE_ACCEPTED",
  reported_complete: "COMPLETION_REPORTED", completion_accepted: "COMPLETION_ACCEPTED",
};

function stateFromRow(row: Record<string, unknown>): CommitmentState {
  return {
    title: row.title as string, project: row.project as string, ownerName: row.owner_name as string | null,
    recipientName: row.recipient_name as string | null, originalDueDate: row.original_due_date as string | null,
    currentDueDate: row.current_due_date as string | null, proposedDueDate: row.proposed_due_date as string | null,
    status: row.status as CommitmentState["status"],
  };
}

function inputFromCandidate(row: Record<string, unknown>, type: EventType): EventInput {
  return {
    type, title: row.title as string, project: row.project as string, ownerName: row.owner_name as string | null,
    recipientName: row.recipient_name as string | null, dueDate: row.due_date as string | null,
  };
}

async function updateProjection(client: pg.PoolClient, workspaceId: string, commitmentId: string, state: CommitmentState) {
  await client.query(
    `UPDATE commitments SET title=$3, project=$4, owner_name=$5, recipient_name=$6, original_due_date=$7,
     current_due_date=$8, proposed_due_date=$9, status=$10, updated_at=now() WHERE workspace_id=$1 AND id=$2`,
    [workspaceId, commitmentId, state.title, state.project, state.ownerName, state.recipientName,
      state.originalDueDate, state.currentDueDate, state.proposedDueDate, state.status],
  );
}

export async function reviewCandidate(db: pg.Pool, workspaceId: string, candidateId: string, action: "approve" | "reject", actor = "operator", recipientConfirmed = false, sourceFieldsConfirmed = false) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT ce.*, ce.due_date::text AS due_date, c.project, c.display_text, c.conversation_at FROM candidate_events ce
       JOIN conversations c ON c.id=ce.conversation_id AND c.workspace_id=ce.workspace_id
       WHERE ce.workspace_id=$1 AND ce.id=$2 FOR UPDATE OF ce`, [workspaceId, candidateId],
    );
    if (!found.rows[0]) throw new AppError(404, "NOT_FOUND", "Candidate not found");
    const candidate = found.rows[0];
    if (candidate.status !== "pending") {
      if (candidate.status === "approved" && action === "approve") {
        const existing = await client.query("SELECT commitment_id FROM commitment_events WHERE candidate_id=$1 AND workspace_id=$2", [candidateId, workspaceId]);
        if (!existing.rows[0]) throw new AppError(409, "BROKEN_HISTORY", "Approved candidate has no event");
        await client.query("COMMIT");
        return { commitmentId: existing.rows[0].commitment_id as string, alreadyReviewed: true };
      }
      throw new AppError(409, "ALREADY_REVIEWED", "Candidate has already been reviewed");
    }
    if (candidate.display_text.slice(candidate.quote_start, candidate.quote_end) !== candidate.quote) {
      throw new AppError(422, "UNSUPPORTED_EVIDENCE", "Candidate evidence no longer matches source");
    }
    if (action === "reject") {
      await client.query("UPDATE candidate_events SET status='rejected' WHERE workspace_id=$1 AND id=$2", [workspaceId, candidateId]);
      await client.query("INSERT INTO candidate_review_decisions (workspace_id,candidate_id,action,actor) VALUES ($1,$2,'rejected',$3)", [workspaceId, candidateId, actor]);
      await client.query("COMMIT");
      return { commitmentId: null, alreadyReviewed: false };
    }
    if (candidate.kind === "scope_requested") throw new AppError(409, "REQUEST_NOT_PROMISE", "A request cannot be approved as a promise");
    const needsSourceConfirmation = (candidate.review_reasons as string[]).includes(sourceFieldConfirmationReason);
    if (needsSourceConfirmation && !sourceFieldsConfirmed) throw new AppError(409, "SOURCE_FIELD_CONFIRMATION_REQUIRED", "Confirm model-derived fields against the source before approval");
    let type = eventType[candidate.kind];
    let commitmentId = candidate.linked_commitment_id as string | null;
    if (candidate.kind === "new_commitment" && commitmentId) type = "MATCH_CONFIRMED";
    if (candidate.kind !== "new_commitment" && !commitmentId) throw new AppError(409, "MATCH_REQUIRED", "Select an existing commitment first");
    let previous: CommitmentState | null = null;
    if (commitmentId) {
      const target = await client.query("SELECT *, original_due_date::text AS original_due_date, current_due_date::text AS current_due_date, proposed_due_date::text AS proposed_due_date FROM commitments WHERE workspace_id=$1 AND id=$2 FOR UPDATE", [workspaceId, commitmentId]);
      if (!target.rows[0]) throw new AppError(404, "NOT_FOUND", "Linked commitment not found");
      previous = stateFromRow(target.rows[0]);
      if (previous.project.toLowerCase() !== String(candidate.project).toLowerCase()) throw new AppError(409, "PROJECT_MISMATCH", "Commitment belongs to a different project");
    }
    const input = inputFromCandidate(candidate, type);
    let attribution: "source_speaker" | "human_confirmed" | null = null;
    if (type === "DEADLINE_ACCEPTED" || type === "COMPLETION_ACCEPTED") {
      attribution = verifyRecipientAttribution(candidate.display_text, candidate.quote_start, candidate.quote, previous?.recipientName ?? null, recipientConfirmed);
    }
    const next = transition(previous, input);
    if (!commitmentId) {
      const created = await client.query(
        `INSERT INTO commitments (workspace_id,project,title,owner_name,recipient_name,original_due_date,current_due_date,status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [workspaceId, next.project, next.title, next.ownerName, next.recipientName, next.originalDueDate, next.currentDueDate, next.status],
      );
      commitmentId = created.rows[0].id;
    } else {
      await updateProjection(client, workspaceId, commitmentId, next);
    }
    await client.query(
      `INSERT INTO commitment_events (workspace_id,commitment_id,candidate_id,conversation_id,type,evidence_quote,quote_start,quote_end,previous_state,next_state,actor,occurred_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12)`,
      [workspaceId, commitmentId, candidateId, candidate.conversation_id, type, candidate.quote, candidate.quote_start, candidate.quote_end,
        previous ? JSON.stringify(previous) : null, JSON.stringify(next), actor, candidate.conversation_at],
    );
    await client.query("UPDATE candidate_events SET status='approved' WHERE workspace_id=$1 AND id=$2", [workspaceId, candidateId]);
    const reviewEvidence = { ...(attribution ? { recipientAttribution: attribution } : {}), ...(needsSourceConfirmation ? { sourceFieldsConfirmed: true } : {}) };
    await client.query("INSERT INTO candidate_review_decisions (workspace_id,candidate_id,action,actor,next_value) VALUES ($1,$2,'approved',$3,$4::jsonb)", [workspaceId, candidateId, actor, Object.keys(reviewEvidence).length ? JSON.stringify(reviewEvidence) : null]);
    await client.query("COMMIT");
    return { commitmentId, alreadyReviewed: false, state: next };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function listCommitments(db: pg.Pool, workspaceId: string) {
  const result = await db.query("SELECT *, original_due_date::text AS original_due_date, current_due_date::text AS current_due_date, proposed_due_date::text AS proposed_due_date FROM commitments WHERE workspace_id=$1 ORDER BY updated_at DESC LIMIT 100", [workspaceId]);
  return result.rows;
}

export async function getCommitment(db: pg.Pool, workspaceId: string, commitmentId: string) {
  const current = await db.query("SELECT *, original_due_date::text AS original_due_date, current_due_date::text AS current_due_date, proposed_due_date::text AS proposed_due_date FROM commitments WHERE workspace_id=$1 AND id=$2", [workspaceId, commitmentId]);
  if (!current.rows[0]) throw new AppError(404, "NOT_FOUND", "Commitment not found");
  const events = await db.query(
    `SELECT e.*, c.title AS conversation_title, c.display_text FROM commitment_events e
     JOIN conversations c ON c.id=e.conversation_id AND c.workspace_id=e.workspace_id
     WHERE e.workspace_id=$1 AND e.commitment_id=$2 ORDER BY e.sequence`, [workspaceId, commitmentId],
  );
  return { commitment: current.rows[0], events: events.rows };
}

export async function rebuildCommitment(db: pg.Pool, workspaceId: string, commitmentId: string) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query("SELECT id FROM commitments WHERE workspace_id=$1 AND id=$2 FOR UPDATE", [workspaceId, commitmentId]);
    if (!current.rows[0]) throw new AppError(404, "NOT_FOUND", "Commitment not found");
    const history = await client.query(
      `SELECT e.type, e.previous_state, e.next_state, ce.title, ce.owner_name, ce.recipient_name, ce.due_date::text AS due_date, c.project
       FROM commitment_events e JOIN candidate_events ce ON ce.id=e.candidate_id AND ce.workspace_id=e.workspace_id
       JOIN conversations c ON c.id=e.conversation_id AND c.workspace_id=e.workspace_id
       WHERE e.workspace_id=$1 AND e.commitment_id=$2 ORDER BY e.sequence`, [workspaceId, commitmentId],
    );
    if (!history.rows.length) throw new AppError(409, "NO_HISTORY", "Commitment has no event history");
    let state: CommitmentState | null = null;
    for (const row of history.rows) {
      if (!isDeepStrictEqual(row.previous_state, state)) throw new AppError(409, "BROKEN_HISTORY", "Event history is inconsistent");
      const next = transition(state, inputFromCandidate(row, row.type));
      if (!isDeepStrictEqual(row.next_state, next)) throw new AppError(409, "BROKEN_HISTORY", "Event history is inconsistent");
      state = next;
    }
    await updateProjection(client, workspaceId, commitmentId, state!);
    await client.query("COMMIT");
    return state!;
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
