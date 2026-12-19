import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type pg from "pg";
import { demoFixtures, demoMetadata } from "./fixtures";
import { importConversation } from "@/features/conversations/repository";
import { prepareImport } from "@/features/conversations/schema";
import { processConversation } from "@/features/extraction/service";
import { getCommitment, listCommitments, reviewCandidate, editCandidate } from "@/features/ledger/service";
import { getMatchSuggestions, setCandidateLink } from "@/features/reconciliation/service";
import { AppError } from "@/server/http";
import { listDigests } from "@/features/digest/service";

const cookieName = "commitmentos_demo";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const demoLimits = { maxRecent: 30, maxActive: 200, maxClientHour: 5 };

export function enforceDemoCapacity(active: number, recent: number, clientRecent = 0, limits = demoLimits) {
  if (active >= limits.maxActive || recent >= limits.maxRecent || clientRecent >= limits.maxClientHour) {
    throw new AppError(429, "DEMO_CAPACITY", "Demo capacity is temporarily full. Try again later");
  }
}

export function demoClientHash(request: Request): string | null {
  const key = process.env.DEMO_RATE_LIMIT_KEY;
  const address = request.headers.get("x-forwarded-for")?.trim() ?? "";
  if (!key || key.length < 32 || !isIP(address)) {
    if (process.env.VERCEL === "1") throw new AppError(503, "DEMO_RATE_LIMIT_UNAVAILABLE", "Demo rate limiting is not configured");
    return null;
  }
  return createHmac("sha256", key).update(address).digest("hex");
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) throw new AppError(403, "BAD_ORIGIN", "Request origin is not allowed");
}

export async function startDemo(db: pg.Pool, clientHash: string | null = null, limits = demoLimits) {
  const token = randomBytes(32).toString("base64url");
  const workspaceId = randomUUID();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(539, 1)");
    const capacity = await client.query(
      `SELECT count(*) FILTER (WHERE expires_at > now())::int AS active,
        count(*) FILTER (WHERE created_at > now() - interval '1 minute')::int AS recent,
        count(*) FILTER (WHERE client_hash=$1 AND created_at > now() - interval '1 hour')::int AS client_recent
       FROM demo_sessions`, [clientHash],
    );
    enforceDemoCapacity(capacity.rows[0].active, capacity.rows[0].recent, capacity.rows[0].client_recent, limits);
    await client.query("SELECT cleanup_expired_demo_workspaces(25)");
    await client.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Synthetic demo','Asia/Kolkata')", [workspaceId]);
    await client.query("INSERT INTO demo_sessions (workspace_id,token_hash,client_hash,expires_at) VALUES ($1,$2,$3,now() + interval '1 day')", [workspaceId, hash(token), clientHash]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  return { token, workspaceId };
}

export async function getDemoSession(db: pg.Pool, request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const token = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new AppError(401, "NO_DEMO_SESSION", "Start a demo session first");
  const result = await db.query("SELECT id, workspace_id, next_step FROM demo_sessions WHERE token_hash=$1 AND expires_at > now()", [hash(token)]);
  if (!result.rows[0]) throw new AppError(401, "NO_DEMO_SESSION", "Demo session has expired");
  return result.rows[0] as { id: string; workspace_id: string; next_step: number };
}

export function demoCookie(token: string, request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secure}`;
}

export async function importNextDemoStep(db: pg.Pool, session: { id: string; workspace_id: string }) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query("SELECT next_step FROM demo_sessions WHERE id=$1 AND workspace_id=$2 AND expires_at>now() FOR UPDATE", [session.id, session.workspace_id]);
    if (!locked.rows[0]) throw new AppError(401, "NO_DEMO_SESSION", "Demo session has expired");
    const index = locked.rows[0].next_step as number;
    if (index >= demoFixtures.length) throw new AppError(409, "DEMO_COMPLETE", "All demo conversations are imported");
    const fixture = demoFixtures[index];
    const imported = await importConversation(client, session.workspace_id, prepareImport(demoMetadata(index), fixture.content));
    await processConversation(db, session.workspace_id, imported.conversation.id, "demo", undefined, client);
    await client.query("UPDATE demo_sessions SET next_step=next_step+1 WHERE id=$1", [session.id]);
    await client.query("COMMIT");
    return { importedStep: index + 1, conversationId: imported.conversation.id };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function reviewDemoCandidate(db: pg.Pool, session: { workspace_id: string }, candidateId: string, action: "approve" | "reject", commitmentId?: string | null, edit?: { title?: string; ownerName?: string | null; recipientName?: string | null; dueDate?: string | null }) {
  if (edit) await editCandidate(db, session.workspace_id, candidateId, edit, "demo reviewer");
  if (commitmentId !== undefined) await setCandidateLink(db, session.workspace_id, candidateId, commitmentId);
  return reviewCandidate(db, session.workspace_id, candidateId, action, "demo reviewer");
}

export async function getDemoState(db: pg.Pool, session: { workspace_id: string; next_step: number }) {
  const [conversations, candidatesResult, commitments, digests] = await Promise.all([
    db.query("SELECT id,title,project,source_type,conversation_at,display_text,status FROM conversations WHERE workspace_id=$1 ORDER BY conversation_at", [session.workspace_id]),
    db.query(`SELECT ce.*, ce.due_date::text AS due_date, c.title AS conversation_title, c.project, c.display_text, c.conversation_at
      FROM candidate_events ce JOIN conversations c ON c.id=ce.conversation_id AND c.workspace_id=ce.workspace_id
      WHERE ce.workspace_id=$1 ORDER BY c.conversation_at,ce.event_index`, [session.workspace_id]),
    listCommitments(db, session.workspace_id),
    listDigests(db, session.workspace_id),
  ]);
  const details = await Promise.all(commitments.map((item) => getCommitment(db, session.workspace_id, item.id)));
  const candidates = await Promise.all(candidatesResult.rows.map(async (candidate) => ({
    ...candidate,
    matches: candidate.status === "pending" && candidate.kind !== "scope_requested"
      ? (await getMatchSuggestions(db, session.workspace_id, candidate.id)).suggestions : [],
  })));
  return {
    active: true, nextStep: session.next_step, totalSteps: demoFixtures.length,
    nextFixture: demoFixtures[session.next_step] ? { title: demoFixtures[session.next_step].title, content: demoFixtures[session.next_step].content } : null,
    conversations: conversations.rows, candidates, commitments: details, digests,
  };
}
