import { afterEach, expect, it } from "vitest";
import { authorizeCron } from "../../src/server/auth";

const original = process.env.CRON_SECRET;
afterEach(() => { if (original === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = original; });

it("fails closed without a strong cron secret and rejects invalid bearer tokens", () => {
  delete process.env.CRON_SECRET;
  expect(() => authorizeCron(new Request("https://example.test/api/cron/cleanup"))).toThrowError(/not configured/i);
  process.env.CRON_SECRET = "a".repeat(32);
  expect(() => authorizeCron(new Request("https://example.test/api/cron/cleanup"))).toThrowError(/Authentication required/);
  expect(() => authorizeCron(new Request("https://example.test/api/cron/cleanup", { headers: { authorization: "Bearer wrong" } }))).toThrowError(/Authentication required/);
  expect(() => authorizeCron(new Request("https://example.test/api/cron/cleanup", { headers: { authorization: `Bearer ${"a".repeat(32)}` } }))).not.toThrow();
});
