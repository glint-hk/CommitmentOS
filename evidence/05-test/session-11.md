# Session 11 — Tests and frozen evaluation

**Scope:** Expanded failure/security cases, a fixed synthetic evaluation set, and a repeatable production HTTP walkthrough.

**Commands and results:**

- `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run verify`: ESLint, TypeScript, 47 tests in 11 files, and production build passed.
- Frozen matcher set: 6/6 top-1 labels matched; 0/2 false suggestions among two negative cases. This is a tiny synthetic set, not a measured field false-merge rate. Suggestions still require human selection.
- Four unseen synthetic phrasings: exact-fixture adapter accepted 0/4. Its strict rejection prevents silent fallback; it provides no live-model extraction precision or recall.
- `DATABASE_URL=… npm run start -- -p 3188` and `DEMO_BASE_URL='http://localhost:3188' node scripts/smoke-demo.mjs`: passed five HTTP imports, six review decisions, one closed commitment, five source-grounded events, original deadline `2026-12-11`, accepted deadline `2026-12-14`.

**Failure cases added:** Expired demo tokens fail, one demo workspace cannot review another workspace's candidate, and concurrent import calls create two different sequential steps without duplicate records.

**Limits:** No live OpenAI run, held-out extraction precision/recall, human review-time measure, browser automation of the full flow, or independent security review. Active exact model and effort are unavailable.
