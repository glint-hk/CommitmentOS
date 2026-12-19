import type pg from "pg";
import { AppError } from "@/server/http";
import { FixtureProvider } from "./fixture";
import { GeminiProvider } from "./gemini";
import { OpenAIProvider } from "./openai";
import { groundModelAttributes, promptVersion, reviewReasons, validateExtraction, type ExtractionProvider, type SourceConversation } from "./types";

type Queryable = Pick<pg.Pool, "query" | "connect">;

export async function processConversation(db: Queryable, workspaceId: string, id: string, mode: "demo" | "live", provider?: ExtractionProvider, transactionClient?: pg.PoolClient) {
  const queryDb = transactionClient ?? db;
  const claimed = await queryDb.query(
    "UPDATE conversations SET status = 'processing', updated_at = now() WHERE id = $1 AND workspace_id = $2 AND status IN ('pending', 'failed') RETURNING id, source_type, project, participants, conversation_at, timezone, raw_content, display_text",
    [id, workspaceId],
  );
  if (!claimed.rows[0]) {
    const existing = await queryDb.query("SELECT status FROM conversations WHERE id = $1 AND workspace_id = $2", [id, workspaceId]);
    if (!existing.rows[0]) throw new AppError(404, "NOT_FOUND", "Conversation not found");
    if (existing.rows[0].status === "processing") throw new AppError(409, "PROCESSING", "Conversation is already processing");
    const candidates = await queryDb.query("SELECT *, due_date::text AS due_date FROM candidate_events WHERE conversation_id = $1 AND workspace_id = $2 ORDER BY event_index", [id, workspaceId]);
    return { candidates: candidates.rows, alreadyProcessed: true };
  }
  const row = claimed.rows[0];
  const source: SourceConversation = {
    id: row.id, sourceType: row.source_type, project: row.project, participants: row.participants,
    conversationAt: row.conversation_at.toISOString(), timezone: row.timezone,
    rawContent: row.raw_content, displayText: row.display_text,
  };
  const adapter = provider ?? (mode === "demo" ? new FixtureProvider() : process.env.AI_PROVIDER === "gemini" ? new GeminiProvider() : new OpenAIProvider());
  const started = Date.now();
  try {
    const drafts = validateExtraction(await adapter.extract(source), source.displayText);
    const client = transactionClient ?? await db.connect();
    try {
      if (!transactionClient) await client.query("BEGIN");
      for (const [index, extracted] of drafts.entries()) {
        const grounded = mode === "live" ? groundModelAttributes(extracted) : { draft: extracted, reasons: [] };
        const { draft } = grounded;
        await client.query(
          `INSERT INTO candidate_events (workspace_id, conversation_id, event_index, kind, title, owner_name, recipient_name, due_date, quote, quote_start, quote_end, review_reasons)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) ON CONFLICT (conversation_id, event_index) DO NOTHING`,
          [workspaceId, id, index, draft.kind, draft.title, draft.owner, draft.recipient, draft.dueDate, draft.quote, draft.quoteStart, draft.quoteEnd, JSON.stringify([...reviewReasons(draft), ...grounded.reasons])],
        );
      }
      await client.query("UPDATE conversations SET status = 'processed', updated_at = now() WHERE id = $1 AND workspace_id = $2", [id, workspaceId]);
      await client.query("INSERT INTO extraction_runs (workspace_id, conversation_id, provider, model, prompt_version, status, duration_ms) VALUES ($1,$2,$3,$4,$5,'completed',$6)", [workspaceId, id, adapter.name, adapter.model, promptVersion, Date.now() - started]);
      if (!transactionClient) await client.query("COMMIT");
    } catch (error) { if (!transactionClient) await client.query("ROLLBACK"); throw error; } finally { if (!transactionClient) client.release(); }
    const candidates = await queryDb.query("SELECT *, due_date::text AS due_date FROM candidate_events WHERE conversation_id = $1 AND workspace_id = $2 ORDER BY event_index", [id, workspaceId]);
    return { candidates: candidates.rows, alreadyProcessed: false };
  } catch (error) {
    if (transactionClient) throw error;
    const code = error instanceof AppError ? error.code : "PROCESSING_FAILED";
    await db.query("UPDATE conversations SET status = 'failed', updated_at = now() WHERE id = $1 AND workspace_id = $2", [id, workspaceId]);
    await db.query("INSERT INTO extraction_runs (workspace_id, conversation_id, provider, model, prompt_version, status, error_code, duration_ms) VALUES ($1,$2,$3,$4,$5,'failed',$6,$7)", [workspaceId, id, adapter.name, adapter.model, promptVersion, code, Date.now() - started]);
    throw error;
  }
}
