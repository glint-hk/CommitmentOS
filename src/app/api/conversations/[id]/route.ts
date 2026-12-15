import { NextResponse } from "next/server";
import { z } from "zod";
import { ConversationRepository } from "@/features/conversations/repository";
import { parseCorrection } from "@/features/conversations/schema";
import { parseCorrectionRequest } from "@/features/conversations/transport";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

async function identity(request: Request, context: Context) {
  const workspaceId = authorizePrivate(request);
  const id = (await context.params).id;
  if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Conversation ID is invalid");
  return { workspaceId, id };
}

export async function GET(request: Request, context: Context) {
  try {
    const { workspaceId, id } = await identity(request, context);
    const conversation = await new ConversationRepository(getPool()).get(workspaceId, id);
    if (!conversation) throw new AppError(404, "NOT_FOUND", "Conversation not found");
    return NextResponse.json({ conversation }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { workspaceId, id } = await identity(request, context);
    const correction = parseCorrection(await parseCorrectionRequest(request));
    const result = await new ConversationRepository(getPool()).correct(workspaceId, id, correction);
    if (!result) throw new AppError(404, "NOT_FOUND", "Conversation not found");
    if ("conflict" in result) throw new AppError(409, "ALREADY_PROCESSING", "Only pending conversations can be corrected");
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
