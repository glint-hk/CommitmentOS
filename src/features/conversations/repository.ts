import type pg from "pg";
import { parseMetadata, type Correction, type PreparedImport } from "./schema";
import { AppError } from "@/server/http";

type Queryable = Pick<pg.Pool, "query" | "connect">;

function mapConversation(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    sourceType: row.source_type as string,
    title: row.title as string,
    project: row.project as string,
    participants: row.participants as string[],
    conversationAt: (row.conversation_at as Date).toISOString(),
    timezone: row.timezone as string,
    rawContent: row.raw_content as string,
    displayText: row.display_text as string,
    contentHash: row.content_hash as string,
    status: row.status as string,
    importedAt: (row.imported_at as Date).toISOString(),
    updatedAt: (row.updated_at as Date).toISOString(),
  };
}

const columns = "id, source_type, title, project, participants, conversation_at, timezone, raw_content, display_text, content_hash, status, imported_at, updated_at";
const summaryColumns = "id, source_type, title, project, participants, conversation_at, timezone, content_hash, status, imported_at, updated_at";

export async function importConversation(db: Pick<pg.Pool, "query">, workspaceId: string, input: PreparedImport) {
    const { metadata } = input;
    await db.query("INSERT INTO workspaces (id, name, timezone) VALUES ($1, 'Private workspace', $2) ON CONFLICT (id) DO NOTHING", [workspaceId, metadata.timezone]);
    const result = await db.query(
      `INSERT INTO conversations (workspace_id, source_type, title, project, participants, conversation_at, timezone, raw_content, display_text, content_hash)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
       ON CONFLICT (workspace_id, content_hash) DO NOTHING RETURNING ${columns}`,
      [workspaceId, metadata.sourceType, metadata.title, metadata.project, JSON.stringify(metadata.participants), metadata.conversationAt, metadata.timezone, input.rawContent, input.displayText, input.contentHash],
    );
    if (result.rows[0]) return { conversation: mapConversation(result.rows[0]), duplicate: false };
    const existing = await db.query(`SELECT ${columns} FROM conversations WHERE workspace_id = $1 AND content_hash = $2`, [workspaceId, input.contentHash]);
    if (!existing.rows[0]) throw new Error("Duplicate insert was not visible");
    return { conversation: mapConversation(existing.rows[0]), duplicate: true };
}

export class ConversationRepository {
  constructor(private readonly db: Queryable) {}

  async import(workspaceId: string, input: PreparedImport) {
    return importConversation(this.db, workspaceId, input);
  }

  async list(workspaceId: string) {
    const result = await this.db.query(`SELECT ${summaryColumns} FROM conversations WHERE workspace_id = $1 ORDER BY imported_at DESC LIMIT 100`, [workspaceId]);
    return result.rows.map((row) => {
      const { rawContent: _rawContent, displayText: _displayText, ...summary } = mapConversation(row);
      void _rawContent; void _displayText;
      return summary;
    });
  }

  async get(workspaceId: string, id: string) {
    const result = await this.db.query(`SELECT ${columns} FROM conversations WHERE workspace_id = $1 AND id = $2`, [workspaceId, id]);
    return result.rows[0] ? mapConversation(result.rows[0]) : null;
  }

  async correct(workspaceId: string, id: string, correction: Correction) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(`SELECT ${columns} FROM conversations WHERE workspace_id = $1 AND id = $2 FOR UPDATE`, [workspaceId, id]);
      if (!found.rows[0]) { await client.query("ROLLBACK"); return null; }
      const old = mapConversation(found.rows[0]);
      if (old.status !== "pending") { await client.query("ROLLBACK"); return { conflict: true as const }; }
      const next = {
        title: correction.title ?? old.title,
        project: correction.project ?? old.project,
        participants: correction.participants ?? old.participants,
        conversationAt: correction.conversationAt ?? old.conversationAt,
        timezone: correction.timezone ?? old.timezone,
      };
      if (correction.timezone && !correction.conversationAt) {
        throw new AppError(400, "INVALID_METADATA", "Changing timezone requires a timestamp with a matching offset");
      }
      if (correction.conversationAt) parseMetadata({ ...next, sourceType: old.sourceType });
      if (JSON.stringify(next) === JSON.stringify({ title: old.title, project: old.project, participants: old.participants, conversationAt: old.conversationAt, timezone: old.timezone })) {
        await client.query("COMMIT");
        return { conversation: old, changed: false as const };
      }
      const updated = await client.query(
        `UPDATE conversations SET title = $3, project = $4, participants = $5::jsonb, conversation_at = $6, timezone = $7, updated_at = now()
         WHERE workspace_id = $1 AND id = $2 RETURNING ${columns}`,
        [workspaceId, id, next.title, next.project, JSON.stringify(next.participants), next.conversationAt, next.timezone],
      );
      await client.query(
        "INSERT INTO conversation_metadata_audit (conversation_id, workspace_id, actor, old_metadata, new_metadata) VALUES ($1, $2, 'operator', $3::jsonb, $4::jsonb)",
        [id, workspaceId, JSON.stringify({ title: old.title, project: old.project, participants: old.participants, conversationAt: old.conversationAt, timezone: old.timezone }), JSON.stringify(next)],
      );
      await client.query("COMMIT");
      return { conversation: mapConversation(updated.rows[0]), changed: true as const };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
