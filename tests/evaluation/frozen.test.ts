import { expect, it } from "vitest";
import { demoProject } from "../../src/demo/fixtures";
import { FixtureProvider } from "../../src/features/extraction/fixture";
import { rankMatches, type MatchCandidate, type MatchCommitment } from "../../src/features/reconciliation/matcher";

// Frozen synthetic holdout. None of these strings appears in the five demo fixtures.
const holdout = [
  { text: "Analyst: I'll send the revised cost model by Tuesday. Buyer: Agreed.", expected: "new_commitment" },
  { text: "Analyst: Could we move delivery to Thursday?", expected: "revision_proposed" },
  { text: "Buyer: Thursday works for the cost model.", expected: "revision_accepted" },
  { text: "Buyer: Please add a market-share chart.", expected: "scope_requested" },
] as const;

const base: MatchCandidate = { title: "Revised cost model", project: "Project Alpha", ownerName: "Analyst", recipientName: "Buyer" };
const commitments: MatchCommitment[] = [
  { ...base, id: "correct" },
  { ...base, id: "other-project", project: "Project Beta" },
  { ...base, id: "other-owner", ownerName: "Another analyst" },
  { ...base, id: "other-work", title: "Market share chart" },
];
const matchCases: { candidate: MatchCandidate; expectedTop: string | null }[] = [
  { candidate: base, expectedTop: "correct" },
  { candidate: { ...base, title: "revised cost model" }, expectedTop: "correct" },
  { candidate: { ...base, title: "Market share chart" }, expectedTop: "other-work" },
  { candidate: { ...base, project: "Project Beta" }, expectedTop: "other-project" },
  { candidate: { ...base, ownerName: "Unknown analyst" }, expectedTop: null },
  { candidate: { ...base, title: "Tax filing schedule" }, expectedTop: null },
];

it("reports held-out fixture-adapter coverage without claiming live model accuracy", async () => {
  let supported = 0;
  for (const example of holdout) {
    const source = { id: crypto.randomUUID(), sourceType: "chat", project: demoProject, participants: ["Analyst", "Buyer"], conversationAt: "2026-12-10T04:30:00.000Z", timezone: "Asia/Kolkata", rawContent: example.text, displayText: example.text };
    try { await new FixtureProvider().extract(source); supported++; }
    catch (error) { expect(error).toMatchObject({ code: "NOT_DEMO_FIXTURE" }); }
  }
  expect(supported).toBe(0);
  console.info(`Frozen extraction holdout: ${supported}/${holdout.length} accepted by exact-fixture adapter; live-model precision/recall not measured`);
});

it("reports ranked-match accuracy and false-positive suggestions on a frozen set", () => {
  const results = matchCases.map(({ candidate, expectedTop }) => {
    const top = rankMatches(candidate, commitments)[0]?.commitmentId ?? null;
    return { top, expectedTop };
  });
  const correct = results.filter((item) => item.top === item.expectedTop).length;
  const falseSuggestions = results.filter((item) => item.expectedTop === null && item.top !== null).length;
  console.info(`Frozen matcher holdout: top-1 ${correct}/${results.length}; false suggestions ${falseSuggestions}/2 negative cases`);
  expect(results).toHaveLength(6);
  expect(falseSuggestions).toBe(0);
});
