import { NextResponse } from "next/server";
import { demoClientHash, demoCookie, requireSameOrigin, startDemo } from "@/demo/session";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const result = await startDemo(getPool(), demoClientHash(request));
    return NextResponse.json({ active: true }, { headers: { "Set-Cookie": demoCookie(result.token, request), "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
