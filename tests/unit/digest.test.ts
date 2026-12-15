import { expect, it } from "vitest";
import { classifyDigest } from "../../src/features/digest/service";

it("classifies due, overdue and pending acceptance from reviewed state", () => {
  const rows = [
    { id: "a", title: "Due", status: "active", current_due_date: "2026-12-11", proposed_due_date: null },
    { id: "b", title: "Late", status: "active", current_due_date: "2026-12-09", proposed_due_date: "2026-12-14" },
    { id: "c", title: "Delivered", status: "reported_complete", current_due_date: "2026-12-08", proposed_due_date: null },
    { id: "d", title: "Closed", status: "closed", current_due_date: "2026-12-01", proposed_due_date: "2026-12-14" },
  ];
  expect(classifyDigest(rows, "2026-12-10").map((item) => `${item.commitmentId}:${item.kind}`)).toEqual([
    "a:due_soon", "b:pending_deadline_acceptance", "b:overdue", "c:pending_completion_acceptance",
  ]);
});
