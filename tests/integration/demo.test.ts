import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getDemoSession, getDemoState, importNextDemoStep, requireSameOrigin, reviewDemoCandidate, startDemo } from "../../src/demo/session";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
beforeAll(() => { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required"); });
afterAll(async () => { await db.end(); });
const origin = "http://localhost:3000";
const testLimits = { maxRecent: 1_000_000, maxActive: 1_000_000, maxClientHour: 5 };
const createDemo = (pool: pg.Pool, clientHash: string | null = null) => startDemo(pool, clientHash, testLimits);
const request = (token?: string) => new Request(`${origin}/api/demo/state`, { headers: token ? { cookie: `commitmentos_demo=${token}` } : {} });

it("isolates browser demo sessions and requires same origin for mutations", async () => {
  const a = await createDemo(db);
  const b = await createDemo(db);
  expect(a.workspaceId).not.toBe(b.workspaceId);
  expect((await getDemoSession(db, request(a.token))).workspace_id).toBe(a.workspaceId);
  await expect(getDemoSession(db, request())).rejects.toMatchObject({ code: "NO_DEMO_SESSION" });
  await expect(getDemoSession(db, request("wrong"))).rejects.toMatchObject({ code: "NO_DEMO_SESSION" });
  expect(() => requireSameOrigin(new Request(`${origin}/api/demo/step`, { headers: { origin } }))).not.toThrow();
  expect(() => requireSameOrigin(new Request(`${origin}/api/demo/step`, { headers: { origin: "https://elsewhere.test" } }))).toThrow();
  const sessionA = await getDemoSession(db, request(a.token));
  await importNextDemoStep(db, sessionA);
  expect((await getDemoState(db, await getDemoSession(db, request(a.token)))).conversations).toHaveLength(1);
  expect((await getDemoState(db, await getDemoSession(db, request(b.token)))).conversations).toHaveLength(0);
});

it("runs the reviewed five-step demo to one closed commitment", async () => {
  const started = await createDemo(db);
  const session = () => getDemoSession(db, request(started.token));
  let commitmentId = "";
  for (let step = 0; step < 5; step++) {
    await importNextDemoStep(db, await session());
    const state = await getDemoState(db, await session());
    expect(state.nextStep).toBe(step + 1);
    const pending = state.candidates.filter((item) => item.status === "pending");
    for (const candidate of pending) {
      if (candidate.kind === "scope_requested") {
        await expect(reviewDemoCandidate(db, await session(), candidate.id, "approve")).rejects.toMatchObject({ code: "REQUEST_NOT_PROMISE" });
        await reviewDemoCandidate(db, await session(), candidate.id, "reject");
      } else {
        const result = await reviewDemoCandidate(db, await session(), candidate.id, "approve", step ? commitmentId : undefined);
        commitmentId = result.commitmentId!;
      }
    }
  }
  const state = await getDemoState(db, await session());
  expect(state.commitments).toHaveLength(1);
  expect(state.commitments[0].commitment).toMatchObject({ status: "closed", original_due_date: "2026-12-11", current_due_date: "2026-12-14" });
  expect(state.commitments[0].events).toHaveLength(5);
  await expect(importNextDemoStep(db, await session())).rejects.toMatchObject({ code: "DEMO_COMPLETE" });
});

it("rejects expired sessions and cross-workspace review IDs", async () => {
  const a = await createDemo(db);
  const b = await createDemo(db);
  const sessionA = await getDemoSession(db, request(a.token));
  const sessionB = await getDemoSession(db, request(b.token));
  await importNextDemoStep(db, sessionA);
  const candidateId = (await getDemoState(db, await getDemoSession(db, request(a.token)))).candidates[0].id;
  await expect(reviewDemoCandidate(db, sessionB, candidateId, "approve")).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect((await getDemoState(db, await getDemoSession(db, request(b.token)))).candidates).toHaveLength(0);
  await db.query("UPDATE demo_sessions SET expires_at=now()-interval '1 second' WHERE id=$1", [sessionA.id]);
  await expect(getDemoSession(db, request(a.token))).rejects.toMatchObject({ code: "NO_DEMO_SESSION" });
  await expect(importNextDemoStep(db, sessionA)).rejects.toMatchObject({ code: "NO_DEMO_SESSION" });
});

it("serializes concurrent demo-step requests without duplicate imports", async () => {
  const started = await createDemo(db);
  const session = await getDemoSession(db, request(started.token));
  const results = await Promise.all([importNextDemoStep(db, session), importNextDemoStep(db, session)]);
  expect(results.map((item) => item.importedStep).sort()).toEqual([1, 2]);
  const state = await getDemoState(db, await getDemoSession(db, request(started.token)));
  expect(state.conversations).toHaveLength(2);
  expect(state.candidates).toHaveLength(2);
});

it("handles simultaneous requests at the production connection-pool limit", async () => {
  const limited = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 1000 });
  try {
    const started = await createDemo(limited);
    const session = await getDemoSession(limited, request(started.token));
    const results = await Promise.all(Array.from({ length: 5 }, () => importNextDemoStep(limited, session)));
    expect(results.map((item) => item.importedStep).sort()).toEqual([1, 2, 3, 4, 5]);
  } finally { await limited.end(); }
});

it("purges an expired synthetic workspace and its ledger history", async () => {
  const privateWorkspace = crypto.randomUUID();
  await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Private control','Asia/Kolkata')", [privateWorkspace]);
  const started = await createDemo(db);
  const session = await getDemoSession(db, request(started.token));
  await importNextDemoStep(db, session);
  const state = await getDemoState(db, await getDemoSession(db, request(started.token)));
  await reviewDemoCandidate(db, session, state.candidates[0].id, "approve");
  await db.query("UPDATE demo_sessions SET expires_at=now()-interval '1 second' WHERE id=$1", [session.id]);
  await db.query("SELECT cleanup_expired_demo_workspaces(100)");
  for (const table of ["workspaces", "demo_sessions", "conversations", "candidate_events", "commitments", "commitment_events", "candidate_review_decisions"]) {
    const result = await db.query(`SELECT count(*)::int AS count FROM ${table} WHERE ${table === "workspaces" ? "id" : "workspace_id"}=$1`, [started.workspaceId]);
    expect(result.rows[0].count).toBe(0);
  }
  expect((await db.query("SELECT count(*)::int AS count FROM workspaces WHERE id=$1", [privateWorkspace])).rows[0].count).toBe(1);
});

it("enforces the per-client creation limit across fresh sessions", async () => {
  const clientHash = crypto.randomUUID().replaceAll("-", "").repeat(2);
  for (let index = 0; index < 5; index++) await createDemo(db, clientHash);
  await expect(createDemo(db, clientHash)).rejects.toMatchObject({ code: "DEMO_CAPACITY", status: 429 });
  expect((await db.query("SELECT count(*)::int AS count FROM demo_sessions WHERE client_hash=$1", [clientHash])).rows[0].count).toBe(5);
});
