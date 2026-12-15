import { afterEach, describe, expect, it, vi } from "vitest";
import { demoFixtures, demoMetadata, demoProject } from "../../src/demo/fixtures";
import { FixtureProvider } from "../../src/features/extraction/fixture";
import { OpenAIProvider } from "../../src/features/extraction/openai";
import { validateExtraction } from "../../src/features/extraction/types";

const source = (index: number) => ({
  id: crypto.randomUUID(), sourceType: "chat", project: demoProject,
  participants: ["Consultant", "Client"], conversationAt: new Date(demoMetadata(index).conversationAt).toISOString(),
  timezone: "Asia/Kolkata", rawContent: demoFixtures[index].content, displayText: demoFixtures[index].content,
});

afterEach(() => { vi.unstubAllGlobals(); delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_MODEL; });

describe("extraction boundary", () => {
  it("grounds every fixture event in exact source text", async () => {
    for (let index = 0; index < demoFixtures.length; index++) {
      const conversation = source(index);
      const events = validateExtraction(await new FixtureProvider().extract(conversation), conversation.displayText);
      expect(events.length).toBe(demoFixtures[index].events.length);
      for (const event of events) expect(conversation.displayText.slice(event.quoteStart, event.quoteEnd)).toBe(event.quote);
    }
  });

  it("does not substitute fixture output for arbitrary text", async () => {
    await expect(new FixtureProvider().extract({ ...source(0), rawContent: "Unrelated text" })).rejects.toMatchObject({ code: "NOT_DEMO_FIXTURE" });
  });

  it("rejects unsupported evidence and invalid dates", () => {
    const event = { kind: "new_commitment", title: "Analysis", owner: "A", recipient: "B", dueDate: "2026-12-11", quote: "Missing", quoteStart: 0, quoteEnd: 7 };
    expect(() => validateExtraction({ events: [event] }, "Different text")).toThrow();
    expect(() => validateExtraction({ events: [{ ...event, quote: "Different", quoteEnd: 9, dueDate: "2026-02-30" }] }, "Different text")).toThrow();
  });

  it("requires a configured live model and key", async () => {
    await expect(new OpenAIProvider().extract(source(0))).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED" });
  });

  it("uses structured output and rejects a refusal without leaking raw output", async () => {
    process.env.OPENAI_MODEL = "test-model";
    process.env.OPENAI_API_KEY = "test-key";
    const fakeFetch = vi.fn(async (_url: string, options: RequestInit) => {
      const request = JSON.parse(String(options.body));
      expect(request.store).toBe(false);
      expect(request.text.format.type).toBe("json_schema");
      return new Response(JSON.stringify({ status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "No" }] }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fakeFetch);
    await expect(new OpenAIProvider().extract(source(0))).rejects.toMatchObject({ code: "AI_NO_OUTPUT" });
    expect(fakeFetch).toHaveBeenCalledOnce();
  });
});
