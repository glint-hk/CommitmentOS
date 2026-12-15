import { NextResponse } from "next/server";
import { ConversationRepository } from "@/features/conversations/repository";
import { parseImportRequest } from "@/features/conversations/transport";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    const input = await parseImportRequest(request);
    const result = await new ConversationRepository(getPool()).import(workspaceId, input);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function GET(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    const conversations = await new ConversationRepository(getPool()).list(workspaceId);
    return NextResponse.json({ conversations }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
