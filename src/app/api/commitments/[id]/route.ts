import { NextResponse } from "next/server";
import { z } from "zod";
import { getCommitment } from "@/features/ledger/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { AppError, errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const workspaceId = authorizePrivate(request);
    const id = (await context.params).id;
    if (!z.uuid().safeParse(id).success) throw new AppError(400, "INVALID_ID", "Commitment ID is invalid");
    return NextResponse.json(await getCommitment(getPool(), workspaceId, id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
