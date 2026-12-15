import { NextResponse } from "next/server";
import { listDigests, runDigest } from "@/features/digest/service";
import { parseDigestRequest } from "@/features/digest/request";
import { authorizePrivate } from "@/server/auth";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    return NextResponse.json({ runs: await listDigests(getPool(), workspaceId) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const workspaceId = authorizePrivate(request);
    const forDate = await parseDigestRequest(request);
    return NextResponse.json(await runDigest(getPool(), workspaceId, forDate, "operator"), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
