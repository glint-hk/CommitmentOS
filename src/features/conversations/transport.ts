import { AppError, decodeUtf8, readLimitedBody } from "@/server/http";
import { MAX_CONTENT_BYTES, MAX_REQUEST_BYTES, prepareImport, type PreparedImport } from "./schema";

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { throw new AppError(400, "INVALID_JSON", "Request JSON is invalid"); }
}

export async function parseImportRequest(request: Request): Promise<PreparedImport> {
  const contentType = request.headers.get("content-type") ?? "";
  const body = await readLimitedBody(request, MAX_REQUEST_BYTES);
  if (contentType.toLowerCase().startsWith("application/json")) {
    const payload = parseJson(decodeUtf8(body));
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new AppError(400, "INVALID_JSON", "Request JSON is invalid");
    const { content, ...metadata } = payload as Record<string, unknown>;
    return prepareImport(metadata, content);
  }
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA", "Use JSON or multipart form data");
  }
  let form: FormData;
  try {
    form = await new Request("http://localhost/import", { method: "POST", headers: { "content-type": contentType }, body: new Uint8Array(body).buffer }).formData();
  } catch { throw new AppError(400, "INVALID_MULTIPART", "Form data is invalid"); }
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError(400, "MISSING_FILE", "Select a TXT or JSON file");
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension !== "txt" && extension !== "json") throw new AppError(415, "UNSUPPORTED_FILE", "Only TXT and JSON files are supported");
  if (file.size > MAX_CONTENT_BYTES) throw new AppError(413, "TOO_LARGE", "Conversation exceeds size limit");
  if (file.type && !["text/plain", "application/json", "application/octet-stream"].includes(file.type)) {
    throw new AppError(415, "UNSUPPORTED_FILE", "File content type is unsupported");
  }
  const participantsValue = form.get("participants");
  const metadata = {
    sourceType: form.get("sourceType"),
    title: form.get("title"),
    project: form.get("project"),
    participants: participantsValue ? parseJson(String(participantsValue)) : [],
    conversationAt: form.get("conversationAt"),
    timezone: form.get("timezone"),
  };
  if ((extension === "json") !== (metadata.sourceType === "json")) {
    throw new AppError(400, "INVALID_METADATA", "JSON source type requires a JSON file");
  }
  return prepareImport(metadata, decodeUtf8(new Uint8Array(await file.arrayBuffer())));
}

export async function parseCorrectionRequest(request: Request): Promise<unknown> {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA", "Use JSON");
  }
  return parseJson(decodeUtf8(await readLimitedBody(request, 16 * 1024)));
}
