import { NextResponse } from "next/server";
import { z } from "zod";
import { processConversation } from "@/features/extraction/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse, readLimitedBody } from "@/server/http";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const workspaceId = authorizePrivate(request);
    const id = (await context.params).id;
    if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Conversation ID is invalid");
    const body = await readLimitedBody(request, 2048);
    let mode: unknown;
    try { mode = JSON.parse(new TextDecoder().decode(body)).mode; } catch { throw new AppError(400, "INVALID_JSON", "Invalid processing request"); }
    if (mode !== "demo" && mode !== "live") throw new AppError(400, "INVALID_MODE", "Select demo or live mode");
    const result = await processConversation(getPool(), workspaceId, id, mode);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
