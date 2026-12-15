# Session 13 — Source, migration and security review

**Review status:** This was a fresh source-led review in the same assistant thread that authored earlier code. It is not an independent second-person review. Inspected the conversation repository and transport, demo session/route code, extraction service, lifecycle domain/service, migrations 0001–0005, and existing tests. Reproduced the findings below before fixing them.

| Severity | Finding and reproduction | Fix and verification |
|---|---|---|
| High | [Demo import](../../src/demo/session.ts) held a `demo_sessions` row lock while [conversation import](../../src/features/conversations/repository.ts) and [processing](../../src/features/extraction/service.ts) acquired more pool connections. With five simultaneous requests and the production pool limit of five, `npx vitest run tests/integration/demo.test.ts` failed with `timeout exceeded when trying to connect`. | Import and processing now use the same locked PostgreSQL transaction client. The five-request regression passes; full `npm run verify` passes. |
| Medium | [Metadata correction](../../src/features/conversations/repository.ts) accepted a timezone-only change even though the stored original offset could no longer be checked. The new test expected 400 but observed 200 before the fix. | A timezone correction must include a matching offset timestamp. The test now confirms 400 for timezone-only and 200 for a matching pair; full verify passes. |

**Additional checks:** Private routes use a server-bound workspace ID and constant-time token hash comparison. Demo IDs are checked against the session workspace. SQL values are parameterized. Candidate quotations and offsets are checked before review; transition rules require proposal acceptance and completion acceptance. The five-fixture HTTP smoke passed in Session 11. These observations are bounded by the inspected code and tests, not a penetration test.

**Open production blockers:** Public demo creation has no rate limit or expired-workspace purge, so repeated starts can grow the database. Private access is a single-operator token, with no real-user retention/deletion policy. The live model path, external hosting, independent reviewer, and formal accessibility audit remain unverified. Do not treat this as production security approval.

**Commands:** The focused conversation test initially failed 200-versus-400; the five-request demo test initially failed with pool timeout. After fixes, both focused suites passed (15 tests), and `DATABASE_URL=… npm run verify` passed ESLint, TypeScript, 49 tests in 11 files, and production build.
