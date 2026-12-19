import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL });
beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  await db.connect();
  await db.query("BEGIN");
  try {
    await db.query(readFileSync("db/app-role.sql", "utf8"));
    await db.query("COMMIT");
  } catch (error) { await db.query("ROLLBACK"); throw error; }
});
afterAll(async () => { await db.end(); });

it("lets the application role insert data and run cleanup without owning history", async () => {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE commitmentos_app");
    expect((await db.query("SELECT current_user AS role")).rows[0].role).toBe("commitmentos_app");
    await db.query("INSERT INTO workspaces (id,name,timezone) VALUES ($1,'Role test','UTC')", [crypto.randomUUID()]);
    expect((await db.query("SELECT cleanup_expired_demo_workspaces(1) AS removed")).rows[0].removed).toBeGreaterThanOrEqual(0);
  } finally { await db.query("ROLLBACK"); }

  for (const sql of ["DELETE FROM commitment_events WHERE false", "CREATE TABLE app_role_should_not_create (id integer)"]) {
    await db.query("BEGIN");
    try {
      await db.query("SET LOCAL ROLE commitmentos_app");
      await expect(db.query(sql)).rejects.toMatchObject({ code: "42501" });
    } finally { await db.query("ROLLBACK"); }
  }
});
