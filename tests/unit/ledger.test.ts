import { expect, it } from "vitest";
import { transition } from "../../src/features/ledger/domain";

const base = { type: "CREATED" as const, title: "Final pricing analysis", project: "Synthetic consulting engagement", ownerName: "Consultant", recipientName: "Client", dueDate: "2026-12-11" };

it("keeps original and accepted deadlines distinct until revision acceptance", () => {
  const created = transition(null, base);
  const proposed = transition(created, { ...base, type: "DEADLINE_PROPOSED", dueDate: "2026-12-14" });
  expect(proposed).toMatchObject({ originalDueDate: "2026-12-11", currentDueDate: "2026-12-11", proposedDueDate: "2026-12-14" });
  const accepted = transition(proposed, { ...base, type: "DEADLINE_ACCEPTED", dueDate: "2026-12-14" });
  expect(accepted).toMatchObject({ originalDueDate: "2026-12-11", currentDueDate: "2026-12-14", proposedDueDate: null });
});

it("keeps reported completion distinct from closure", () => {
  const created = transition(null, base);
  const reported = transition(created, { ...base, type: "COMPLETION_REPORTED" });
  expect(reported.status).toBe("reported_complete");
  expect(transition(reported, { ...base, type: "COMPLETION_ACCEPTED" }).status).toBe("closed");
});

it("rejects acceptance before proposal and closure before report", () => {
  const created = transition(null, base);
  expect(() => transition(created, { ...base, type: "DEADLINE_ACCEPTED", dueDate: "2026-12-14" })).toThrow();
  expect(() => transition(created, { ...base, type: "COMPLETION_ACCEPTED" })).toThrow();
});
