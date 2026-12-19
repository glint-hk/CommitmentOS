import { readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error("MIGRATION_DATABASE_URL is required");
const db = new pg.Client({ connectionString });
await db.connect();
try {
  await db.query("BEGIN");
  await db.query(await readFile("db/app-role.sql", "utf8"));
  await db.query("COMMIT");
  console.log("Provisioned commitmentos_app grants; a new role stays NOLOGIN until the database owner enables it with a password");
} catch (error) { await db.query("ROLLBACK"); throw error; }
finally { await db.end(); }
