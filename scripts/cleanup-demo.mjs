import pg from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
let removed = 0;
try {
  for (let batch = 0; batch < 100; batch++) {
    const result = await db.query("SELECT cleanup_expired_demo_workspaces(100) AS removed");
    const count = result.rows[0].removed;
    removed += count;
    if (count < 100) break;
    if (batch === 99) throw new Error("Cleanup reached 100 batches; rerun to continue");
  }
  console.log(`Removed ${removed} expired demo workspaces`);
} finally { await db.end(); }
