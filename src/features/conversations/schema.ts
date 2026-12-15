import { createHash } from "node:crypto";
import { z } from "zod";
import { AppError } from "@/server/http";

export const MAX_CONTENT_BYTES = 1024 * 1024;
export const MAX_REQUEST_BYTES = MAX_CONTENT_BYTES + 32 * 1024;

const text = (max: number) => z.string().trim().min(1).max(max);
const timestamp = z.string().refine((value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && !Number.isNaN(Date.parse(value)), "Use an ISO timestamp with UTC offset");
const timezone = z.string().refine((value) => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
}, "Invalid IANA timezone");

function timestampMatchesTimezone(value: string, zone: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!match) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const local = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return local.year === match[1] && local.month === match[2] && local.day === match[3]
    && local.hour === match[4] && local.minute === match[5] && local.second === (match[6] ?? "00");
}

export const metadataSchema = z.object({
  sourceType: z.enum(["transcript", "email", "chat", "whatsapp", "json"]),
  title: text(200),
  project: text(200),
  participants: z.array(text(100)).max(50).default([]),
  conversationAt: timestamp,
  timezone,
}).strict();

export const correctionSchema = metadataSchema.omit({ sourceType: true }).partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field");

const fixtureSchema = z.object({
  messages: z.array(z.object({ speaker: text(100), text: text(10000) }).passthrough()).min(1).max(1000),
}).passthrough();

export type Metadata = z.infer<typeof metadataSchema>;
export type Correction = z.infer<typeof correctionSchema>;

export interface PreparedImport {
  metadata: Metadata;
  rawContent: string;
  displayText: string;
  contentHash: string;
}

export function parseMetadata(value: unknown): Metadata {
  const result = metadataSchema.safeParse(value);
  if (!result.success) throw new AppError(400, "INVALID_METADATA", "Conversation metadata is invalid");
  if (!timestampMatchesTimezone(result.data.conversationAt, result.data.timezone)) {
    throw new AppError(400, "INVALID_METADATA", "Conversation timestamp and timezone disagree");
  }
  return result.data;
}

export function parseCorrection(value: unknown): Correction {
  const result = correctionSchema.safeParse(value);
  if (!result.success) throw new AppError(400, "INVALID_METADATA", "Conversation metadata is invalid");
  return result.data;
}

export function prepareImport(value: unknown, rawContent: unknown): PreparedImport {
  const metadata = parseMetadata(value);
  if (typeof rawContent !== "string" || rawContent.includes("\0") || !rawContent.trim()) {
    throw new AppError(400, "INVALID_CONTENT", "Conversation content is invalid");
  }
  if (Buffer.byteLength(rawContent, "utf8") > MAX_CONTENT_BYTES) {
    throw new AppError(413, "TOO_LARGE", "Conversation exceeds size limit");
  }
  let displayText = rawContent;
  if (metadata.sourceType === "json") {
    let parsed: unknown;
    try { parsed = JSON.parse(rawContent.replace(/^\uFEFF/, "")); } catch { throw new AppError(400, "INVALID_JSON", "JSON conversation is invalid"); }
    const result = fixtureSchema.safeParse(parsed);
    if (!result.success) throw new AppError(400, "INVALID_JSON", "JSON conversation needs a messages array");
    displayText = result.data.messages.map((message) => `${message.speaker}: ${message.text}`).join("\n");
  }
  return {
    metadata,
    rawContent,
    displayText,
    contentHash: createHash("sha256").update(Buffer.from(rawContent, "utf8")).digest("hex"),
  };
}
