import { NextResponse } from "next/server";
import { z } from "zod";
import { getMatchSuggestions, setCandidateLink } from "@/features/reconciliation/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse, readLimitedBody } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

async function identify(request: Request, context: Context) {
  const workspaceId = authorizePrivate(request);
  const id = (await context.params).id;
  if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Candidate ID is invalid");
  return { workspaceId, id };
}

export async function GET(request: Request, context: Context) {
  try {
    const { workspaceId, id } = await identify(request, context);
    const result = await getMatchSuggestions(getPool(), workspaceId, id);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request, context: Context) {
  try {
    const { workspaceId, id } = await identify(request, context);
    const body = await readLimitedBody(request, 4096);
    let payload: unknown;
    try { payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); }
    catch { throw new AppError(400, "INVALID_JSON", "Match selection is invalid"); }
    const parsed = z.object({ commitmentId: z.uuid().nullable() }).strict().safeParse(payload);
    if (!parsed.success) throw new AppError(400, "INVALID_MATCH", "Select a commitment or unlink");
    const result = await setCandidateLink(getPool(), workspaceId, id, parsed.data.commitmentId);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
