import { afterEach, describe, expect, it, vi } from "vitest";
import { demoFixtures, demoMetadata, demoProject } from "../../src/demo/fixtures";
import { FixtureProvider } from "../../src/features/extraction/fixture";
import { GeminiProvider } from "../../src/features/extraction/gemini";
import { OpenAIProvider } from "../../src/features/extraction/openai";
import { groundModelAttributes, sourceFieldConfirmationReason, validateExtraction } from "../../src/features/extraction/types";

const source = (index: number) => ({
  id: crypto.randomUUID(), sourceType: "chat", project: demoProject,
  participants: ["Consultant", "Client"], conversationAt: new Date(demoMetadata(index).conversationAt).toISOString(),
  timezone: "Asia/Kolkata", rawContent: demoFixtures[index].content, displayText: demoFixtures[index].content,
});

afterEach(() => { vi.unstubAllGlobals(); delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_MODEL; delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_MODEL; });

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

  it("does not promote unsupported model attributes from a valid quotation", () => {
    const event = validateExtraction({ events: [{
      kind: "new_commitment", title: "Analysis", owner: "Invented", recipient: "Unknown",
      dueDate: "2030-01-01", quote: "Client: No deadline was agreed.", quoteStart: 0, quoteEnd: 31,
    }] }, "Client: No deadline was agreed.")[0];
    const result = groundModelAttributes(event);
    expect(result.draft).toMatchObject({ owner: null, recipient: null, dueDate: null });
    expect(result.reasons).toHaveLength(3);
    const supported = groundModelAttributes({ ...event, owner: "Client", dueDate: null });
    expect(supported.draft.owner).toBe("Client");
    expect(supported.reasons).toContain(sourceFieldConfirmationReason);
    expect(groundModelAttributes({ ...event, owner: "Clien", recipient: null, dueDate: null }).draft.owner).toBeNull();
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

  it("requires Gemini configuration and accepts only complete structured output", async () => {
    await expect(new GeminiProvider().extract(source(0))).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED" });
    process.env.GEMINI_MODEL = "test-model";
    process.env.GEMINI_API_KEY = "test-key";
    const fixtureEvent = demoFixtures[0].events[0];
    const event = { ...fixtureEvent, quoteStart: demoFixtures[0].content.indexOf(fixtureEvent.quote), quoteEnd: demoFixtures[0].content.indexOf(fixtureEvent.quote) + fixtureEvent.quote.length };
    const fakeFetch = vi.fn(async (_url: string, options: RequestInit) => {
      const request = JSON.parse(String(options.body));
      expect(request.generationConfig.responseMimeType).toBe("application/json");
      expect(request.generationConfig.responseJsonSchema.properties.events.type).toBe("array");
      expect((options.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
      return new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ events: [event] }) }] } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fakeFetch);
    const output = await new GeminiProvider().extract(source(0));
    expect(validateExtraction(output, source(0).displayText)).toHaveLength(1);
    expect(fakeFetch).toHaveBeenCalledOnce();
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS" }] }), { status: 200 }));
    await expect(new GeminiProvider().extract(source(0))).rejects.toMatchObject({ code: "AI_INCOMPLETE" });
  });
});
