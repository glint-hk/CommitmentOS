import { NextResponse } from "next/server";
import { getDemoSession, getDemoState } from "@/demo/session";
import { getPool } from "@/server/db";
import { AppError, errorResponse } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const db = getPool();
    const session = await getDemoSession(db, request);
    return NextResponse.json(await getDemoState(db, session), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof AppError && error.code === "NO_DEMO_SESSION") return NextResponse.json({ active: false }, { headers: { "Cache-Control": "no-store" } });
    return errorResponse(error);
  }
}
