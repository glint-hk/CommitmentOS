import { NextResponse } from "next/server";
import { authorizeCron } from "@/server/auth";
import { getPool } from "@/server/db";
import { errorResponse } from "@/server/http";
import { z } from "zod";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    authorizeCron(request);
    const db = getPool();
    const workspaceId = process.env.WORKSPACE_ID;
    if (workspaceId && !z.uuid().safeParse(workspaceId).success) throw new Error("Invalid private workspace configuration");
    let removed = 0;
    for (let batch = 0; batch < 10; batch++) {
      const result = await db.query("SELECT cleanup_expired_demo_workspaces(100) AS removed");
      const count = result.rows[0].removed as number;
      removed += count;
      if (count < 100) break;
    }
    const privatePurged = workspaceId
      ? (await db.query("SELECT cleanup_private_workspace_if_expired($1) AS purged", [workspaceId])).rows[0].purged as boolean
      : false;
    return NextResponse.json({ removed, privatePurged }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
