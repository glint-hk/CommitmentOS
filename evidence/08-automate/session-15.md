# Session 15 — Idempotent in-app digest

**Implementation:** Migration 0006 stores one digest snapshot per workspace/date. The service derives due-soon (within two calendar days), overdue, pending deadline acceptance, and pending completion acceptance from reviewed commitment projections. It stores no unreviewed candidates and sends no external message. Private runs require the operator bearer token; demo runs require an isolated session cookie and same-origin mutation. A CLI invokes the private API with up to three attempts for transient failures.

**Observed commands and results:**

- `DATABASE_URL=… npm run db:migrate` applied `0006_digest.sql`.
- Focused digest unit/integration suites passed 3/3 tests, covering classification, same-date idempotence, workspace isolation, invalid dates, wrong origin, and missing cookie.
- `DATABASE_URL=… npm run verify` passed ESLint, TypeScript, 52 tests in 13 files, and production build.
- `DEMO_BASE_URL=http://localhost:3190 node scripts/smoke-demo.mjs` passed the five-conversation lifecycle and a protected digest run/retry: the first reviewed commitment appeared as due soon; the retry reused the run ID.
- The private `npm run digest:run` command against a disposable local workspace created a 0-item run for `2026-12-10`, then reused the same run ID on a second invocation. An incorrect bearer token returned HTTP 401 and exit code 1. A local mock server returned 503 once then 200; the CLI made exactly two calls and succeeded.

**Limits:** No scheduler was installed or remote run observed. The CLI's 0-item private run proves authenticated execution and idempotence, not classification; classification was separately exercised with synthetic reviewed commitments and the demo HTTP run. Digest snapshots are immutable for a workspace/date, so later reviews require a new date or an explicit future rerun policy. Retention and production monitoring remain open. Active exact model/effort unavailable.
