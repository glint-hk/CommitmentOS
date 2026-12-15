const origin = process.env.DEMO_BASE_URL ?? "http://localhost:3000";
let cookie = "";

async function call(path, body, headers = {}) {
  const response = await fetch(new URL(path, origin), {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "content-type": "application/json", origin }), ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  return { status: response.status, data: await response.json() };
}

function check(condition, message) { if (!condition) throw new Error(message); }

const ready = await call("/api/ready");
check(ready.status === 200 && ready.data.status === "ready", "database readiness check failed");
check((await call("/api/demo/state")).data.active === false, "unauthenticated demo state should be inactive");
check((await call("/api/demo/start", {}, { origin: "https://attacker.invalid" })).status === 403, "cross-origin start should fail");
check((await call("/api/demo/start", {})).status === 200, "demo start should succeed");

let commitmentId;
for (let index = 0; index < 5; index++) {
  const imported = await call("/api/demo/step", {});
  check(imported.status === 200 && imported.data.importedStep === index + 1, `step ${index + 1} import failed`);
  const state = (await call("/api/demo/state")).data;
  check(state.conversations.length === index + 1, `step ${index + 1} conversation count is wrong`);
  for (const candidate of state.candidates.filter((item) => item.status === "pending")) {
    const action = candidate.kind === "scope_requested" ? "reject" : "approve";
    const result = await call("/api/demo/review", { candidateId: candidate.id, action, ...(index && action === "approve" ? { commitmentId } : {}) });
    check(result.status === 200, `step ${index + 1} review failed: ${JSON.stringify(result.data)}`);
    if (result.data.commitmentId) commitmentId = result.data.commitmentId;
  }
}

const state = (await call("/api/demo/state")).data;
const detail = state.commitments[0];
check(state.commitments.length === 1, "expected one commitment");
check(detail.commitment.status === "closed", "commitment did not close");
check(detail.commitment.original_due_date === "2026-12-11", "original deadline changed");
check(detail.commitment.current_due_date === "2026-12-14", "accepted deadline is wrong");
check(detail.events.map((item) => item.type).join(",") === "CREATED,DEADLINE_PROPOSED,DEADLINE_ACCEPTED,COMPLETION_REPORTED,COMPLETION_ACCEPTED", "event sequence is wrong");
check(detail.events.every((event) => event.display_text.slice(event.quote_start, event.quote_end) === event.evidence_quote), "event evidence is ungrounded");
check(state.candidates.every((item) => item.status !== "pending"), "pending candidates remain");
console.log("PASS demo HTTP smoke: 5 imports, 6 review decisions, 1 closed commitment, 5 grounded events, original 2026-12-11, accepted 2026-12-14");
