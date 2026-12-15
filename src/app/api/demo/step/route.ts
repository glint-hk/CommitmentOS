import { NextResponse } from "next/server";
import { getDemoSession, importNextDemoStep, requireSameOrigin } from "@/demo/session";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const db = getPool();
    const session = await getDemoSession(db, request);
    return NextResponse.json(await importNextDemoStep(db, session), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}
