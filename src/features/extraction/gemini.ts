import { AppError } from "@/server/http";
import { extractionInstruction } from "./instruction";
import { kindValues, type ExtractionProvider, type SourceConversation } from "./types";

const nullableString = { type: ["string", "null"] };
const responseJsonSchema = {
  type: "object", additionalProperties: false, required: ["events"],
  properties: { events: { type: "array", items: {
    type: "object", additionalProperties: false,
    required: ["kind", "title", "owner", "recipient", "dueDate", "quote", "quoteStart", "quoteEnd"],
    properties: {
      kind: { type: "string", enum: [...kindValues] }, title: { type: "string" },
      owner: nullableString, recipient: nullableString, dueDate: nullableString,
      quote: { type: "string" }, quoteStart: { type: "integer" }, quoteEnd: { type: "integer" },
    },
  } } },
};

export class GeminiProvider implements ExtractionProvider {
  name = "gemini";
  model = process.env.GEMINI_MODEL ?? null;

  async extract(conversation: SourceConversation): Promise<unknown> {
    const key = process.env.GEMINI_API_KEY;
    if (!key || !this.model) throw new AppError(503, "AI_NOT_CONFIGURED", "Live extraction is not configured");
    if (!/^[A-Za-z0-9._-]+$/.test(this.model)) throw new AppError(503, "AI_NOT_CONFIGURED", "Live extraction model is invalid");
    let response: Response;
    try {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
        method: "POST", signal: AbortSignal.timeout(20_000),
        headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: extractionInstruction }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify({
            conversationAt: conversation.conversationAt, timezone: conversation.timezone,
            participants: conversation.participants, project: conversation.project, text: conversation.displayText,
          }) }] }],
          generationConfig: { candidateCount: 1, temperature: 0, maxOutputTokens: 1800, responseMimeType: "application/json", responseJsonSchema },
        }),
      });
    } catch { throw new AppError(503, "AI_UNAVAILABLE", "Live extraction is unavailable"); }
    if (!response.ok) throw new AppError(503, "AI_UNAVAILABLE", "Live extraction is unavailable");
    let payload: { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }> };
    try { payload = await response.json(); } catch { throw new AppError(422, "INVALID_EXTRACTION", "Live extraction returned invalid JSON"); }
    if (payload.candidates?.length !== 1 || payload.candidates[0].finishReason !== "STOP") {
      throw new AppError(422, "AI_INCOMPLETE", "Live extraction did not complete");
    }
    const output = payload.candidates[0].content?.parts?.map((part) => part.text ?? "").join("");
    if (!output) throw new AppError(422, "AI_NO_OUTPUT", "Live extraction returned no usable output");
    try { return JSON.parse(output); } catch { throw new AppError(422, "INVALID_EXTRACTION", "Live extraction returned invalid JSON"); }
  }
}
