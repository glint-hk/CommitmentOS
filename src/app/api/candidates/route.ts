import { NextResponse } from "next/server";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    const result = await getPool().query(
      `SELECT ce.*, ce.due_date::text AS due_date, c.title AS conversation_title, c.project, c.display_text, c.conversation_at
       FROM candidate_events ce JOIN conversations c ON c.id = ce.conversation_id AND c.workspace_id = ce.workspace_id
       WHERE ce.workspace_id = $1 ORDER BY c.conversation_at, ce.event_index LIMIT 100`, [workspaceId],
    );
    return NextResponse.json({ candidates: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
