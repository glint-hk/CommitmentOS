import { expect, it } from "vitest";
import { enforceDemoCapacity } from "../../src/demo/session";

it("bounds recent and active demo sessions", () => {
  expect(() => enforceDemoCapacity(1, 1, { maxActive: 2, maxRecent: 2 })).not.toThrow();
  expect(() => enforceDemoCapacity(2, 0, { maxActive: 2, maxRecent: 2 })).toThrowError(/capacity/i);
  expect(() => enforceDemoCapacity(0, 2, { maxActive: 2, maxRecent: 2 })).toThrowError(/capacity/i);
});
