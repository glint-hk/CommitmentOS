import { NextResponse } from "next/server";
import { getDemoSession, requireSameOrigin } from "@/demo/session";
import { listDigests, runDigest } from "@/features/digest/service";
import { parseDigestRequest } from "@/features/digest/request";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const db = getPool();
    const session = await getDemoSession(db, request);
    return NextResponse.json({ runs: await listDigests(db, session.workspace_id) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const db = getPool();
    const session = await getDemoSession(db, request);
    const forDate = await parseDigestRequest(request);
    return NextResponse.json(await runDigest(db, session.workspace_id, forDate, "demo reviewer"), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
