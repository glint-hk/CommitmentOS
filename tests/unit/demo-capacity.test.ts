import { expect, it } from "vitest";
import { demoClientHash, enforceDemoCapacity } from "../../src/demo/session";

it("bounds recent and active demo sessions", () => {
  const limits = { maxActive: 2, maxRecent: 2, maxClientHour: 2 };
  expect(() => enforceDemoCapacity(1, 1, 1, limits)).not.toThrow();
  expect(() => enforceDemoCapacity(2, 0, 0, limits)).toThrowError(/capacity/i);
  expect(() => enforceDemoCapacity(0, 2, 0, limits)).toThrowError(/capacity/i);
  expect(() => enforceDemoCapacity(0, 0, 2, limits)).toThrowError(/capacity/i);
});

it("uses a keyed client hash and fails closed on Vercel without trusted rate-limit inputs", () => {
  const beforeKey = process.env.DEMO_RATE_LIMIT_KEY;
  const beforeVercel = process.env.VERCEL;
  try {
    process.env.VERCEL = "1";
    delete process.env.DEMO_RATE_LIMIT_KEY;
    const request = new Request("https://example.test/api/demo/start", { headers: { "x-forwarded-for": "203.0.113.10" } });
    expect(() => demoClientHash(request)).toThrowError(/not configured/);
    process.env.DEMO_RATE_LIMIT_KEY = "s".repeat(32);
    expect(demoClientHash(request)).toMatch(/^[0-9a-f]{64}$/);
    expect(demoClientHash(request)).not.toBe(demoClientHash(new Request(request.url, { headers: { "x-forwarded-for": "203.0.113.11" } })));
    expect(() => demoClientHash(new Request(request.url, { headers: { "x-forwarded-for": "spoofed, 203.0.113.10" } }))).toThrowError(/not configured/);
  } finally {
    if (beforeKey === undefined) delete process.env.DEMO_RATE_LIMIT_KEY; else process.env.DEMO_RATE_LIMIT_KEY = beforeKey;
    if (beforeVercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = beforeVercel;
  }
});
