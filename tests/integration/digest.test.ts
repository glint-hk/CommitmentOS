import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getDemoSession, importNextDemoStep, reviewDemoCandidate, startDemo } from "../../src/demo/session";
import { listDigests, runDigest } from "../../src/features/digest/service";
import { GET as demoList, POST as demoRun } from "../../src/app/api/demo/digest/route";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
beforeAll(() => { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required"); });
afterAll(async () => { await db.end(); });
const origin = "http://localhost:3000";
const createDemo = () => startDemo(db, null, { maxRecent: 1_000_000, maxActive: 1_000_000, maxClientHour: 5 });
const request = (token: string, method = "GET", body?: object, requestOrigin = origin) => new Request(`${origin}/api/demo/digest`, { method, headers: { cookie: `commitmentos_demo=${token}`, ...(body ? { "content-type": "application/json", origin: requestOrigin } : {}) }, body: body ? JSON.stringify(body) : undefined });

it("creates one protected digest snapshot and reuses it on retry", async () => {
  const a = await createDemo();
  const b = await createDemo();
  const session = await getDemoSession(db, request(a.token));
  await importNextDemoStep(db, session);
  const candidate = await db.query("SELECT id FROM candidate_events WHERE workspace_id=$1", [a.workspaceId]);
  await reviewDemoCandidate(db, session, candidate.rows[0].id, "approve");
  const first = await runDigest(db, a.workspaceId, "2026-12-10", "test");
  const retry = await runDigest(db, a.workspaceId, "2026-12-10", "test");
  expect(first.alreadyRun).toBe(false);
  expect(retry.alreadyRun).toBe(true);
  expect(retry.run.id).toBe(first.run.id);
  expect(first.run.items).toMatchObject([{ kind: "due_soon", dueDate: "2026-12-11" }]);
  expect(await listDigests(db, b.workspaceId)).toEqual([]);
  const audit = await db.query("SELECT count(*)::int AS count FROM digest_runs WHERE workspace_id=$1 AND for_date='2026-12-10'", [a.workspaceId]);
  expect(audit.rows[0].count).toBe(1);
  await expect(runDigest(db, a.workspaceId, "2026-02-30", "test")).rejects.toMatchObject({ code: "INVALID_DATE" });
});

it("requires a demo cookie and same-origin mutation", async () => {
  const started = await createDemo();
  expect((await demoRun(request(started.token, "POST", { forDate: "2026-12-10" }, "https://attacker.invalid"))).status).toBe(403);
  expect((await demoRun(new Request(`${origin}/api/demo/digest`, { method: "POST", headers: { "content-type": "application/json", origin }, body: "{}" }))).status).toBe(401);
  expect((await demoRun(request(started.token, "POST", { forDate: "2026-02-30" }))).status).toBe(400);
  expect((await demoList(request(started.token))).status).toBe(200);
});
