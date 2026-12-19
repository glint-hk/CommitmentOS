# Skeptical review and remediation 02

Date: 19 December 2026. Scope: source, migrations, tests, local PostgreSQL and production HTTP behavior at the local `main` checkout. This is an assistant-led review; no external human reviewer or hosted deployment was observed.

## Reproduced findings and fixes

| Priority | Finding and evidence before fix | Fix and verification |
|---|---|---|
| P0 | `validateExtraction` verified quotation offsets and date syntax but accepted owner, recipient and due date claims absent from the quotation. The integration stub reproduced a candidate claiming `Invented`, `Unknown`, and `2030-01-01` from `Client: No deadline was agreed.` | Live processing now nulls unsupported model attributes and adds review reasons. Surviving model fields need an explicit `sourceFieldsConfirmed` approval assertion, recorded in `candidate_review_decisions`. Unit and database integration tests verify the hold and the audit. This is conservative lexical grounding plus human review, not proof of a statement's meaning. |
| P0 | In the disposable database, a rolled-back `UPDATE commitment_events SET evidence_quote='tampered'` updated one row; the catalog had zero triggers on commitment events and review decisions. | Migrations 0007 and 0009 block ordinary updates and deletes of active event history, approved candidates, and review/match decisions; source text is immutable and processed conversation metadata is frozen. The integration test receives PostgreSQL `P0001` for event update/delete, source/project update, approved-candidate update, and review-audit update. Expired synthetic demo history has a deletion exception. A migration-owning DB role can still alter triggers, so production role separation is pending. |
| P0 | `startDemo` inserted an unlimited workspace/session per call. The disposable database had 31 sessions, including 3 expired, with no cleanup path. | New starts are serialized with a DB advisory transaction lock and limited to 30 per minute and 200 active sessions globally. Accepted starts purge up to 25 expired synthetic workspaces. `npm run demo:cleanup` drains the rest in bounded batches. Integration tests verify full expired-workspace deletion, including an event, while a private workspace remains. A local production HTTP run returned 20 successes then 15 HTTP 429 responses over 35 starts. No per-IP limiter or unattended scheduler is installed. |
| P0 | Matcher inputs omitted time, so same project/title/parties could suggest work years apart. | Suggestions now compare the candidate source time with the commitment's latest event time and exclude gaps over 180 days; unit and database integration regressions check the recurring-work case. Manual links remain available for genuine long-running work. Full source-identity reconciliation is still not implemented. |
| P0 release | `npm audit --omit=dev` found one critical Next and one high Zod advisory at the prior lockfile. A full audit also found Vitest and transitive development advisories. | Pinned Next and ESLint config 16.5.3, Zod 4.6.7, Vitest 5.1.2; renamed the ESM Vitest config to `.mts`. Final `npm audit --json` reported zero vulnerabilities. This is a package-advisory result, not a guarantee of application security. |

## Commands and observed outcomes

- Initial `git status --short --branch`: clean `main...origin/main` before edits.
- Disposable PostgreSQL 16.14 on port 55439: source and audit inspection, rolled-back event update succeeded; session count was `31|3` (all|expired). Fresh disposable cluster on port 55440 applied migrations 0001–0009 from an empty database with `DATABASE_URL=… npm run db:migrate`.
- Focused extraction, ledger, demo, and matcher tests passed after their respective changes.
- `DATABASE_URL='postgres://commitmentos@localhost:55440/commitmentos?host=/tmp' npm run verify`: ESLint and TypeScript passed; final rerun passed 62/62 tests in 14 files and the Next 16.5.3 production build.
- `DEMO_BASE_URL=http://localhost:3194 node scripts/smoke-demo.mjs`: passed five imports, six review decisions, one closed commitment, five exact source quotations, and idempotent protected digest. The local production server and fresh PostgreSQL cluster were stopped afterward.
- `npm audit --json`: exit 0, zero reported vulnerabilities after the pinned upgrades. The earlier production audit reported 1 critical and 1 high advisory; the full pre-upgrade audit reported 2 critical and 1 moderate advisory.
- `DATABASE_URL=… npm run demo:cleanup` against the earlier disposable database exited 0 and reported zero expired workspaces at that moment; the integration test exercised actual deletion.

## Plan coverage: what is and is not complete

| Plan IDs | Verified state |
|---|---|
| 01–04 | Hypotheses, PRD, architecture and scaffold exist; user interviews and product-owner design checkpoint are pending. |
| 05–08 | Import, exact demo extraction, live adapter code, manual reconciliation, and flagship ledger work locally. Live model execution and full source-identity/out-of-order reconciliation are unverified or incomplete. |
| 09–11 | Synthetic UI, usage docs, local tests and held-out fixture evaluation exist. Private import/review remains API-only; formal accessibility and human usability testing are pending. |
| 12 | Controlled model/effort comparison not run; actual model settings and API configuration were unavailable. |
| 13 | Assistant-led source review and the fixes above are verified locally; an external human reviewer remains pending. |
| 14 | Local build/readiness/HTTP smoke verified; no hosted Vercel runtime or restore rehearsal observed. |
| 15 | Local authenticated digest and retry behavior verified; no trusted scheduler observed. |
| 16 | Local evidence pack exists; exportable screenshots, official rubric and final competition submission remain pending. |

The plan is **not fully implemented**. A green local build does not establish production readiness. Remaining gates include private-data retention/deletion, a restricted DB application role, scheduled demo cleanup, per-client abuse protection/monitoring, live-model evaluation, external review, hosted smoke, and competition evidence the owner must supply.

Exact active Codex model ID and reasoning effort: not available from the runtime. The recommended effort for subsequent security and data-integrity review is high; the actual setting must be recorded by the operator.
