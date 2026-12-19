import type pg from "pg";
import { AppError } from "@/server/http";
import { rankMatches } from "./matcher";

export async function getMatchSuggestions(db: pg.Pool, workspaceId: string, candidateId: string) {
  const candidate = await db.query(
    `SELECT ce.id, ce.title, ce.owner_name, ce.recipient_name, ce.linked_commitment_id, c.project, c.conversation_at
     FROM candidate_events ce JOIN conversations c ON c.id = ce.conversation_id AND c.workspace_id = ce.workspace_id
     WHERE ce.workspace_id = $1 AND ce.id = $2 AND ce.status = 'pending'`,
    [workspaceId, candidateId],
  );
  if (!candidate.rows[0]) throw new AppError(404, "NOT_FOUND", "Pending candidate not found");
  const row = candidate.rows[0];
  const found = await db.query(
    `SELECT cm.id, cm.title, cm.project, cm.owner_name, cm.recipient_name,
       (SELECT max(e.occurred_at) FROM commitment_events e WHERE e.workspace_id=cm.workspace_id AND e.commitment_id=cm.id) AS last_event_at
     FROM commitments cm WHERE cm.workspace_id = $1 AND lower(cm.project) = lower($2) ORDER BY cm.updated_at DESC LIMIT 100`,
    [workspaceId, row.project],
  );
  return {
    linkedCommitmentId: row.linked_commitment_id as string | null,
    suggestions: rankMatches(
      { title: row.title, project: row.project, ownerName: row.owner_name, recipientName: row.recipient_name, conversationAt: row.conversation_at.toISOString() },
      found.rows.map((item) => ({ id: item.id, title: item.title, project: item.project, ownerName: item.owner_name, recipientName: item.recipient_name, lastEventAt: item.last_event_at?.toISOString() })),
    ),
  };
}

export async function setCandidateLink(db: pg.Pool, workspaceId: string, candidateId: string, commitmentId: string | null) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const candidate = await client.query("SELECT linked_commitment_id FROM candidate_events WHERE workspace_id = $1 AND id = $2 AND status = 'pending' FOR UPDATE", [workspaceId, candidateId]);
    if (!candidate.rows[0]) throw new AppError(404, "NOT_FOUND", "Pending candidate not found");
    if (commitmentId) {
      const target = await client.query("SELECT 1 FROM commitments WHERE workspace_id = $1 AND id = $2", [workspaceId, commitmentId]);
      if (!target.rows[0]) throw new AppError(404, "NOT_FOUND", "Commitment not found");
    }
    const previous = candidate.rows[0].linked_commitment_id as string | null;
    if (previous === commitmentId) { await client.query("COMMIT"); return { linkedCommitmentId: commitmentId, changed: false }; }
    await client.query("UPDATE candidate_events SET linked_commitment_id = $3 WHERE workspace_id = $1 AND id = $2", [workspaceId, candidateId, commitmentId]);
    await client.query(
      "INSERT INTO match_decisions (workspace_id, candidate_id, previous_commitment_id, selected_commitment_id, actor) VALUES ($1,$2,$3,$4,'operator')",
      [workspaceId, candidateId, previous, commitmentId],
    );
    await client.query("COMMIT");
    return { linkedCommitmentId: commitmentId, changed: true };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
