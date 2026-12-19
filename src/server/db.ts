import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { getIntegrationToken } from "@vercel/integrations";
import { parseIntoClientConfig } from "pg-connection-string";

let pool: pg.Pool | undefined;

export function databasePoolConfig(connectionString: string, onVercel: boolean): pg.PoolConfig {
  const parsed = parseIntoClientConfig(connectionString);
  return {
    ...parsed,
    ...(onVercel && !parsed.password ? { password: () => getIntegrationToken("neon") } : {}),
    max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000,
  };
}

export function getPool(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!connectionString) throw new Error("APP_DATABASE_URL or DATABASE_URL is required");
    pool = new pg.Pool(databasePoolConfig(connectionString, process.env.VERCEL === "1"));
    if (process.env.VERCEL === "1") attachDatabasePool(pool);
  }
  return pool;
}
