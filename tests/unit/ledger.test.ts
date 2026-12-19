import { expect, it } from "vitest";
import { transition } from "../../src/features/ledger/domain";
import { verifyRecipientAttribution } from "../../src/features/ledger/attribution";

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

it("cannot revise a closed commitment when a proposal was pending at closure", () => {
  const created = transition(null, base);
  const proposed = transition(created, { ...base, type: "DEADLINE_PROPOSED", dueDate: "2026-12-14" });
  const reported = transition(proposed, { ...base, type: "COMPLETION_REPORTED" });
  const closed = transition(reported, { ...base, type: "COMPLETION_ACCEPTED" });
  expect(closed).toMatchObject({ status: "closed", currentDueDate: "2026-12-11", proposedDueDate: null });
  expect(() => transition(closed, { ...base, type: "DEADLINE_ACCEPTED", dueDate: "2026-12-14" })).toThrow();
});

it("requires recipient attribution for acceptance evidence", () => {
  expect(verifyRecipientAttribution("Client: Monday is fine.", 8, "Monday is fine.", "Client", false)).toBe("source_speaker");
  expect(() => verifyRecipientAttribution("Consultant: Monday is fine.", 12, "Monday is fine.", "Client", true)).toThrowError(/Source speaker/);
  expect(() => verifyRecipientAttribution("Third party: Monday is fine.", 13, "Monday is fine.", "Client", true)).toThrowError(/Source speaker/);
  expect(() => verifyRecipientAttribution("Monday is fine.", 0, "Monday is fine.", "Client", false)).toThrowError(/Confirm that/);
  expect(verifyRecipientAttribution("Monday is fine.", 0, "Monday is fine.", "Client", true)).toBe("human_confirmed");
});
