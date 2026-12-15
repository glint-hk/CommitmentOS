import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as list, POST as create } from "../../src/app/api/conversations/route";
import { GET as detail, PATCH as correct } from "../../src/app/api/conversations/[id]/route";
import { ConversationRepository } from "../../src/features/conversations/repository";
import { prepareImport } from "../../src/features/conversations/schema";

const token = "integration-only-token-with-at-least-32-characters";
const workspaceId = "00000000-0000-4000-8000-000000000001";
const baseMetadata = {
  sourceType: "chat",
  title: "Pricing",
  project: "Consulting demo",
  participants: ["Consultant", "Client"],
  conversationAt: "2026-12-10T09:00:00+05:30",
  timezone: "Asia/Kolkata",
};
const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

beforeAll(() => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  process.env.WORKSPACE_TOKEN = token;
  process.env.WORKSPACE_ID = workspaceId;
});
afterAll(async () => { await db.end(); });

function body(content: string) { return JSON.stringify({ ...baseMetadata, content }); }
function request(url: string, method: string, content: string, authorized = true) {
  return new Request(url, { method, headers: authorized ? headers : { "content-type": "application/json" }, body: content });
}

describe("private conversation API", () => {
  it("imports once, preserves source, and returns the existing record on retry", async () => {
    const content = `Consultant: I will send the pricing analysis. ${crypto.randomUUID()}`;
    const first = await create(request("http://localhost/api/conversations", "POST", body(content)));
    expect(first.status).toBe(201);
    const firstJson = await first.json();
    expect(firstJson.conversation.rawContent).toBe(content);
    expect(firstJson.conversation.status).toBe("pending");
    const retry = await create(request("http://localhost/api/conversations", "POST", body(content)));
    expect(retry.status).toBe(200);
    const retryJson = await retry.json();
    expect(retryJson.duplicate).toBe(true);
    expect(retryJson.conversation.id).toBe(firstJson.conversation.id);
    const count = await db.query("SELECT count(*)::int AS count FROM conversations WHERE workspace_id = $1 AND content_hash = $2", [workspaceId, firstJson.conversation.contentHash]);
    expect(count.rows[0].count).toBe(1);
  });

  it("rejects unauthenticated requests before import", async () => {
    const response = await create(request("http://localhost/api/conversations", "POST", body(crypto.randomUUID()), false));
    expect(response.status).toBe(401);
  });

  it("fails closed when the private token is not configured", async () => {
    delete process.env.WORKSPACE_TOKEN;
    try {
      const response = await list(new Request("http://localhost/api/conversations", { headers }));
      expect(response.status).toBe(503);
    } finally {
      process.env.WORKSPACE_TOKEN = token;
    }
  });

  it("keeps another workspace invisible by ID and list", async () => {
    const otherWorkspace = crypto.randomUUID();
    const other = await new ConversationRepository(db).import(otherWorkspace, prepareImport(baseMetadata, `Other ${crypto.randomUUID()}`));
    const byId = await detail(new Request(`http://localhost/api/conversations/${other.conversation.id}`, { headers }), context(other.conversation.id));
    expect(byId.status).toBe(404);
    const foreignCorrection = await correct(request(`http://localhost/api/conversations/${other.conversation.id}`, "PATCH", JSON.stringify({ title: "Changed" })), context(other.conversation.id));
    expect(foreignCorrection.status).toBe(404);
    const listed = await list(new Request("http://localhost/api/conversations", { headers }));
    expect(listed.status).toBe(200);
    const summaries = (await listed.json()).conversations;
    expect(summaries.some((item: { id: string }) => item.id === other.conversation.id)).toBe(false);
    expect(summaries.every((item: Record<string, unknown>) => !("rawContent" in item) && !("displayText" in item))).toBe(true);
  });

  it("audits a metadata correction without changing the source", async () => {
    const content = `Client: Please send an update. ${crypto.randomUUID()}`;
    const imported = await create(request("http://localhost/api/conversations", "POST", body(content)));
    const id = (await imported.json()).conversation.id;
    const correction = await correct(request(`http://localhost/api/conversations/${id}`, "PATCH", JSON.stringify({ title: "Updated title" })), context(id));
    expect(correction.status).toBe(200);
    const updated = (await correction.json()).conversation;
    expect(updated.title).toBe("Updated title");
    expect(updated.rawContent).toBe(content);
    const audit = await db.query("SELECT old_metadata, new_metadata FROM conversation_metadata_audit WHERE conversation_id = $1", [id]);
    expect(audit.rowCount).toBe(1);
    expect(audit.rows[0].old_metadata.title).toBe("Pricing");
    expect(audit.rows[0].new_metadata.title).toBe("Updated title");
  });

  it("rejects a timezone-only correction that disagrees with the stored timestamp", async () => {
    const imported = await create(request("http://localhost/api/conversations", "POST", body(`Timezone case ${crypto.randomUUID()}`)));
    const id = (await imported.json()).conversation.id;
    const correction = await correct(request(`http://localhost/api/conversations/${id}`, "PATCH", JSON.stringify({ timezone: "UTC" })), context(id));
    expect(correction.status).toBe(400);
    const unchanged = await detail(new Request(`http://localhost/api/conversations/${id}`, { headers }), context(id));
    expect((await unchanged.json()).conversation.timezone).toBe("Asia/Kolkata");
    const paired = await correct(request(`http://localhost/api/conversations/${id}`, "PATCH", JSON.stringify({ timezone: "UTC", conversationAt: "2026-12-10T03:30:00Z" })), context(id));
    expect(paired.status).toBe(200);
    expect((await paired.json()).conversation.timezone).toBe("UTC");
  });

  it("blocks metadata correction after processing begins", async () => {
    const imported = await create(request("http://localhost/api/conversations", "POST", body(`Progress ${crypto.randomUUID()}`)));
    const id = (await imported.json()).conversation.id;
    await db.query("UPDATE conversations SET status = 'processed' WHERE id = $1 AND workspace_id = $2", [id, workspaceId]);
    const result = await correct(request(`http://localhost/api/conversations/${id}`, "PATCH", JSON.stringify({ title: "Too late" })), context(id));
    expect(result.status).toBe(409);
  });

  it("rejects invalid input, unsupported files and excessive request bodies", async () => {
    const invalid = await create(request("http://localhost/api/conversations", "POST", JSON.stringify({ ...baseMetadata, timezone: "Invalid/Zone", content: "text" })));
    expect(invalid.status).toBe(400);
    const empty = await create(request("http://localhost/api/conversations", "POST", body("   ")));
    expect(empty.status).toBe(400);
    const large = await create(request("http://localhost/api/conversations", "POST", body("x".repeat(1024 * 1024 + 1))));
    expect(large.status).toBe(413);
    const form = new FormData();
    for (const [key, value] of Object.entries(baseMetadata)) form.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
    form.set("file", new File(["hello"], "chat.pdf", { type: "application/pdf" }));
    const unsupported = await create(new Request("http://localhost/api/conversations", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form }));
    expect(unsupported.status).toBe(415);
    const invalidUtf8 = new FormData();
    for (const [key, value] of Object.entries(baseMetadata)) invalidUtf8.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
    invalidUtf8.set("file", new File([new Uint8Array([0xff])], "invalid.txt", { type: "text/plain" }));
    const invalidFile = await create(new Request("http://localhost/api/conversations", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: invalidUtf8 }));
    expect(invalidFile.status).toBe(400);
  });

  it("imports a WhatsApp TXT file and a structured JSON file", async () => {
    const whatsapp = new FormData();
    for (const [key, value] of Object.entries({ ...baseMetadata, sourceType: "whatsapp" })) whatsapp.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
    const text = `[10/12/26, 09:00] Consultant: I will send it. ${crypto.randomUUID()}`;
    whatsapp.set("file", new File([text], "chat.txt", { type: "text/plain" }));
    const txt = await create(new Request("http://localhost/api/conversations", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: whatsapp }));
    expect(txt.status).toBe(201);
    expect((await txt.json()).conversation.rawContent).toBe(text);
    const jsonForm = new FormData();
    for (const [key, value] of Object.entries({ ...baseMetadata, sourceType: "json" })) jsonForm.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
    const raw = JSON.stringify({ messages: [{ speaker: "Client", text: `Accepted ${crypto.randomUUID()}` }] });
    jsonForm.set("file", new File([raw], "fixture.json", { type: "application/json" }));
    const json = await create(new Request("http://localhost/api/conversations", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: jsonForm }));
    expect(json.status).toBe(201);
    const record = (await json.json()).conversation;
    expect(record.rawContent).toBe(raw);
    expect(record.displayText).toContain("Client: Accepted");
  });

  it("preserves a UTF-8 BOM from a TXT upload", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(baseMetadata)) form.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
    const content = `\uFEFFHello ${crypto.randomUUID()}`;
    form.set("file", new File([content], "bom.txt", { type: "text/plain" }));
    const result = await create(new Request("http://localhost/api/conversations", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form }));
    expect(result.status).toBe(201);
    expect((await result.json()).conversation.rawContent).toBe(content);
  });
});
