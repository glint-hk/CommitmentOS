import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for integration tests");
  await client.connect();
});

afterAll(async () => {
  await client.end();
});

it("applies the conversation migration idempotently", async () => {
  execFileSync("node", ["scripts/migrate.mjs"], { env: process.env, stdio: "pipe" });
  const result = await client.query("SELECT count(*)::int AS count FROM schema_migrations WHERE name = $1", ["0001_conversations.sql"]);
  expect(result.rows[0].count).toBe(1);
});

it("enforces the workspace and content-hash constraints", async () => {
  await client.query("BEGIN");
  try {
    const workspace = crypto.randomUUID();
    await client.query("INSERT INTO workspaces (id, name, timezone) VALUES ($1, 'Test', 'Asia/Kolkata')", [workspace]);
    const insert = `INSERT INTO conversations (workspace_id, source_type, title, project, participants, conversation_at, timezone, raw_content, display_text, content_hash)
      VALUES ($1, 'chat', 'Test', 'Project', '[]', now(), 'Asia/Kolkata', 'hello', 'hello', $2)`;
    await client.query(insert, [workspace, "a".repeat(64)]);
    await expect(client.query(insert, [workspace, "a".repeat(64)])).rejects.toMatchObject({ code: "23505" });
  } finally {
    await client.query("ROLLBACK");
  }
});
