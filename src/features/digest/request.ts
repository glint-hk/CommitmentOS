import { z } from "zod";
import { AppError, readLimitedBody } from "@/server/http";

const schema = z.object({ forDate: z.string().optional() }).strict();

export async function parseDigestRequest(request: Request) {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA", "Use JSON");
  }
  let raw: unknown;
  try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await readLimitedBody(request, 1024))); }
  catch { throw new AppError(400, "INVALID_JSON", "Digest request is invalid"); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "INVALID_DIGEST", "Digest request is invalid");
  return parsed.data.forDate;
}
