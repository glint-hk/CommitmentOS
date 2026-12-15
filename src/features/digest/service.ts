import type pg from "pg";
import { AppError } from "@/server/http";

export type DigestItem = { commitmentId: string; title: string; kind: "due_soon" | "overdue" | "pending_deadline_acceptance" | "pending_completion_acceptance"; dueDate: string | null };

function localDate(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function classifyDigest(commitments: Array<{ id: string; title: string; status: string; current_due_date: string | null; proposed_due_date: string | null }>, forDate: string): DigestItem[] {
  const soon = new Date(`${forDate}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 2);
  const soonEnd = soon.toISOString().slice(0, 10);
  return commitments.flatMap((item) => {
    const result: DigestItem[] = [];
    if (item.proposed_due_date && (item.status === "active" || item.status === "in_progress")) result.push({ commitmentId: item.id, title: item.title, kind: "pending_deadline_acceptance", dueDate: item.proposed_due_date });
    if (item.status === "reported_complete") result.push({ commitmentId: item.id, title: item.title, kind: "pending_completion_acceptance", dueDate: item.current_due_date });
    if (item.status === "active" || item.status === "in_progress") {
      if (item.current_due_date && item.current_due_date < forDate) result.push({ commitmentId: item.id, title: item.title, kind: "overdue", dueDate: item.current_due_date });
      else if (item.current_due_date && item.current_due_date <= soonEnd) result.push({ commitmentId: item.id, title: item.title, kind: "due_soon", dueDate: item.current_due_date });
    }
    return result;
  });
}

export async function runDigest(db: pg.Pool, workspaceId: string, requestedDate: string | undefined, actor: string) {
  const workspace = await db.query("SELECT timezone FROM workspaces WHERE id=$1", [workspaceId]);
  if (!workspace.rows[0]) throw new AppError(404, "NOT_FOUND", "Workspace not found");
  const forDate = requestedDate ?? localDate(workspace.rows[0].timezone);
  if (!validDate(forDate)) throw new AppError(400, "INVALID_DATE", "Digest date is invalid");
  const found = await db.query("SELECT id,workspace_id,for_date::text AS for_date,items,actor,created_at FROM digest_runs WHERE workspace_id=$1 AND for_date=$2", [workspaceId, forDate]);
  if (found.rows[0]) return { run: found.rows[0], alreadyRun: true };
  const commitments = await db.query("SELECT id,title,status,current_due_date::text AS current_due_date,proposed_due_date::text AS proposed_due_date FROM commitments WHERE workspace_id=$1", [workspaceId]);
  const items = classifyDigest(commitments.rows, forDate);
  const inserted = await db.query(
    "INSERT INTO digest_runs (workspace_id,for_date,items,actor) VALUES ($1,$2,$3::jsonb,$4) ON CONFLICT (workspace_id,for_date) DO NOTHING RETURNING id,workspace_id,for_date::text AS for_date,items,actor,created_at",
    [workspaceId, forDate, JSON.stringify(items), actor],
  );
  if (inserted.rows[0]) return { run: inserted.rows[0], alreadyRun: false };
  const winner = await db.query("SELECT id,workspace_id,for_date::text AS for_date,items,actor,created_at FROM digest_runs WHERE workspace_id=$1 AND for_date=$2", [workspaceId, forDate]);
  if (!winner.rows[0]) throw new AppError(503, "DIGEST_UNAVAILABLE", "Digest run is unavailable");
  return { run: winner.rows[0], alreadyRun: true };
}

export async function listDigests(db: pg.Pool, workspaceId: string) {
  const result = await db.query("SELECT id,for_date::text AS for_date,items,actor,created_at FROM digest_runs WHERE workspace_id=$1 ORDER BY for_date DESC LIMIT 30", [workspaceId]);
  return result.rows;
}
