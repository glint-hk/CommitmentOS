import { describe, expect, it } from "vitest";
import { prepareImport } from "../../src/features/conversations/schema";

const metadata = {
  sourceType: "chat",
  title: "Pricing discussion",
  project: "Client A",
  participants: ["Consultant", "Client"],
  conversationAt: "2026-12-10T09:00:00+05:30",
  timezone: "Asia/Kolkata",
};

describe("conversation validation", () => {
  it("preserves source and hashes exact content bytes", () => {
    const first = prepareImport(metadata, "Consultant: I will send it.\n");
    const second = prepareImport(metadata, "Consultant: I will send it.");
    expect(first.rawContent).toBe("Consultant: I will send it.\n");
    expect(first.displayText).toBe(first.rawContent);
    expect(first.contentHash).not.toBe(second.contentHash);
  });

  it("turns structured JSON into display text without discarding raw JSON", () => {
    const raw = '{"messages":[{"speaker":"Consultant","text":"I will send it."}]}';
    const value = prepareImport({ ...metadata, sourceType: "json" }, raw);
    expect(value.rawContent).toBe(raw);
    expect(value.displayText).toBe("Consultant: I will send it.");
  });

  it.each([
    [{ ...metadata, conversationAt: "2026-12-10" }, "text"],
    [{ ...metadata, timezone: "Not/A_Zone" }, "text"],
    [{ ...metadata, timezone: "UTC" }, "text"],
    [{ ...metadata, conversationAt: "2026-02-30T09:00:00+05:30" }, "text"],
    [{ ...metadata, participants: [""] }, "text"],
    [metadata, "   "],
    [metadata, "x\0y"],
  ])("rejects malformed metadata or content", (meta, content) => {
    expect(() => prepareImport(meta, content)).toThrow();
  });

  it("rejects content over one MiB", () => {
    expect(() => prepareImport(metadata, "a".repeat(1024 * 1024 + 1))).toThrow();
  });

  it("rejects malformed fixture messages", () => {
    expect(() => prepareImport({ ...metadata, sourceType: "json" }, '{"messages":[{"speaker":"A"}]}')).toThrow();
  });

  it("preserves a UTF-8 BOM in original JSON while parsing messages", () => {
    const raw = '\uFEFF{"messages":[{"speaker":"A","text":"Hello"}]}';
    expect(prepareImport({ ...metadata, sourceType: "json" }, raw).rawContent).toBe(raw);
  });
});
