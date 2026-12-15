import { expect, it } from "vitest";
import { rankMatches } from "../../src/features/reconciliation/matcher";

const candidate = { title: "Final pricing analysis", project: "Client A", ownerName: "Consultant", recipientName: "Client" };

it("ranks an exact same-project, same-party commitment without auto-linking", () => {
  const result = rankMatches(candidate, [{ ...candidate, id: "one" }]);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ commitmentId: "one", score: 100 });
  expect(result[0].reasons).toContain("Same owner");
});

it("excludes different projects, conflicting owners and similarly named distinct work", () => {
  const result = rankMatches(candidate, [
    { ...candidate, id: "other-project", project: "Client B" },
    { ...candidate, id: "other-owner", ownerName: "Another person" },
    { ...candidate, id: "distinct", title: "Pricing dashboard migration" },
  ]);
  expect(result).toEqual([]);
});

it("keeps weak identity as a suggestion for human review", () => {
  const result = rankMatches({ ...candidate, ownerName: null, recipientName: null }, [{ ...candidate, id: "one" }]);
  expect(result).toHaveLength(1);
  expect(result[0].score).toBe(70);
});
