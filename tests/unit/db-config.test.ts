import { expect, it } from "vitest";
import { databasePoolConfig } from "../../src/server/db";

it("uses a Vercel integration token only for passwordless hosted URLs", () => {
  const hosted = databasePoolConfig("postgres://neon_user@db.example.test/app?sslmode=verify-full", true);
  expect(typeof hosted.password).toBe("function");
  expect(hosted.ssl).toBeTruthy();
  const explicit = databasePoolConfig("postgres://user:pass@localhost/app", true);
  expect(explicit.password).toBe("pass");
  const local = databasePoolConfig("postgres://user@localhost/app", false);
  expect(local.password).toBe("");
});
