import { NextResponse } from "next/server";
import { z } from "zod";
import { editCandidate } from "@/features/ledger/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse, readLimitedBody } from "@/server/http";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

const name = z.string().trim().min(1).max(100).nullable();
const editSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  ownerName: name.optional(), recipientName: name.optional(),
  dueDate: z.iso.date().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: Context) {
  try {
    const workspaceId = authorizePrivate(request);
    const id = (await context.params).id;
    if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Candidate ID is invalid");
    const body = await readLimitedBody(request, 4096);
    let payload: unknown;
    try { payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); }
    catch { throw new AppError(400, "INVALID_JSON", "Candidate edit is invalid"); }
    const parsed = editSchema.safeParse(payload);
    if (!parsed.success) throw new AppError(400, "INVALID_EDIT", "Candidate edit is invalid");
    return NextResponse.json(await editCandidate(getPool(), workspaceId, id, parsed.data), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
