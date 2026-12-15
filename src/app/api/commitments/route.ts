import { NextResponse } from "next/server";
import { listCommitments } from "@/features/ledger/service";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    return NextResponse.json({ commitments: await listCommitments(getPool(), workspaceId) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
