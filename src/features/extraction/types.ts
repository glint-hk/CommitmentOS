import { z } from "zod";
import { AppError } from "@/server/http";

export const promptVersion = "extract-v1";
export const kindValues = ["new_commitment", "revision_proposed", "revision_accepted", "scope_requested", "reported_complete", "completion_accepted"] as const;

const draftSchema = z.object({
  kind: z.enum(kindValues),
  title: z.string().trim().min(1).max(200),
  owner: z.string().trim().min(1).max(100).nullable(),
  recipient: z.string().trim().min(1).max(100).nullable(),
  dueDate: z.string().nullable(),
  quote: z.string().min(1),
  quoteStart: z.number().int().min(0),
  quoteEnd: z.number().int().min(1),
}).strict();

export const extractionSchema = z.object({ events: z.array(draftSchema).max(25) }).strict();
export type CandidateDraft = z.infer<typeof draftSchema>;
export type ExtractionOutput = z.infer<typeof extractionSchema>;

export interface SourceConversation {
  id: string;
  sourceType: string;
  project: string;
  participants: string[];
  conversationAt: string;
  timezone: string;
  rawContent: string;
  displayText: string;
}

export interface ExtractionProvider {
  name: string;
  model: string | null;
  extract(conversation: SourceConversation): Promise<unknown>;
}

function validDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateExtraction(value: unknown, text: string): CandidateDraft[] {
  const parsed = extractionSchema.safeParse(value);
  if (!parsed.success) throw new AppError(422, "INVALID_EXTRACTION", "Extraction output is invalid");
  for (const event of parsed.data.events) {
    if (event.quoteEnd <= event.quoteStart || text.slice(event.quoteStart, event.quoteEnd) !== event.quote) {
      throw new AppError(422, "UNSUPPORTED_EVIDENCE", "Extracted evidence does not match the source");
    }
    if (event.dueDate !== null && !validDate(event.dueDate)) {
      throw new AppError(422, "INVALID_DEADLINE", "Extracted deadline is invalid");
    }
  }
  return parsed.data.events;
}

export const sourceFieldConfirmationReason = "Confirm model-derived fields against source";

export function groundModelAttributes(event: CandidateDraft): { draft: CandidateDraft; reasons: string[] } {
  const reasons: string[] = [];
  const inQuote = (value: string) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "iu").test(event.quote);
  };
  const draft = { ...event };
  if (draft.owner && !inQuote(draft.owner)) { draft.owner = null; reasons.push("Model owner was not in the supporting quote"); }
  if (draft.recipient && !inQuote(draft.recipient)) { draft.recipient = null; reasons.push("Model recipient was not in the supporting quote"); }
  if (draft.dueDate && !inQuote(draft.dueDate)) { draft.dueDate = null; reasons.push("Model due date was not literal in the supporting quote"); }
  if (draft.owner || draft.recipient || draft.dueDate) reasons.push(sourceFieldConfirmationReason);
  return { draft, reasons };
}

export function reviewReasons(event: CandidateDraft): string[] {
  const reasons: string[] = [];
  if (!event.owner) reasons.push("Owner needs clarification");
  if (!event.recipient) reasons.push("Recipient needs clarification");
  if (event.kind === "revision_proposed") reasons.push("Recipient acceptance needed");
  if (event.kind === "scope_requested") reasons.push("Request is not an accepted promise");
  if (event.kind === "reported_complete") reasons.push("Completion is reported, not accepted");
  if (event.kind !== "new_commitment" && event.kind !== "scope_requested") reasons.push("Confirm existing commitment match");
  return reasons;
}
