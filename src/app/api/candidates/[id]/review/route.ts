import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewCandidate } from "@/features/ledger/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse, readLimitedBody } from "@/server/http";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const workspaceId = authorizePrivate(request);
    const id = (await context.params).id;
    if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Candidate ID is invalid");
    const body = await readLimitedBody(request, 4096);
    let payload: unknown;
    try { payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); }
    catch { throw new AppError(400, "INVALID_JSON", "Review request is invalid"); }
    const parsed = z.object({ action: z.enum(["approve", "reject"]), recipientConfirmed: z.boolean().optional(), sourceFieldsConfirmed: z.boolean().optional() }).strict().safeParse(payload);
    if (!parsed.success) throw new AppError(400, "INVALID_REVIEW", "Select approve or reject");
    const result = await reviewCandidate(getPool(), workspaceId, id, parsed.data.action, "operator", parsed.data.recipientConfirmed, parsed.data.sourceFieldsConfirmed);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
