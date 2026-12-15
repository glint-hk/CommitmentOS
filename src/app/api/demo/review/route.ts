import { NextResponse } from "next/server";
import { z } from "zod";
import { getDemoSession, requireSameOrigin, reviewDemoCandidate } from "@/demo/session";
import { getPool } from "@/server/db";
import { AppError, errorResponse, readLimitedBody } from "@/server/http";

export const runtime = "nodejs";

const editSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  ownerName: z.string().trim().min(1).max(100).nullable().optional(),
  recipientName: z.string().trim().min(1).max(100).nullable().optional(),
  dueDate: z.iso.date().nullable().optional(),
}).strict();
const schema = z.object({
  candidateId: z.uuid(), action: z.enum(["approve", "reject"]),
  commitmentId: z.uuid().nullable().optional(), edit: editSchema.optional(),
}).strict();

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const db = getPool();
    const session = await getDemoSession(db, request);
    const body = await readLimitedBody(request, 4096);
    let raw: unknown;
    try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); }
    catch { throw new AppError(400, "INVALID_JSON", "Review request is invalid"); }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) throw new AppError(400, "INVALID_REVIEW", "Review request is invalid");
    const { candidateId, action, commitmentId, edit } = parsed.data;
    return NextResponse.json(await reviewDemoCandidate(db, session, candidateId, action, commitmentId, edit), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
