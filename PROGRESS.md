# Progress

Updated 15 December 2026 (Asia/Kolkata). Repository began with no commits or tracked files; `.DS_Store` was the only untracked file. The configured remote is `https://github.com/glint-hk/CommitmentOS.git`.

## Session 01 — Understand

Created the project goals, ordered P0 plan, concise agent instructions, problem-discovery notes, architecture options, evidence map, and Stage 1 record. These are analysis and hypotheses, not user validation or a working application. No application code or automated tests were added.

**Decisions:** Protect the five-conversation lifecycle as the differentiated P0 path. Default to a public synthetic demo and private single-user workspace pending product-owner input. Require explicit acceptance of deadline revisions and closure. Keep official competition stage names provisional until workshop materials are available.

**Environment observed:** Git repository with no commits; Node 24.24.0, npm 11.21.3, `pnpm`, `git`, `gh`, and `psql`/`pg_ctl` present. Docker was not found. `gh auth status` reported an invalid token. Available model override options were listed, but the active exact model ID and reasoning effort were not observable. The system identifies the assistant as GPT-6 based; do not treat that as a verified exact runtime model ID.

**Validation:** A Node read-only check passed for final newlines and relative links in all seven Markdown files. A secret-pattern scan returned no matches. No application tests apply to this documentation-only task. Staged diff and whitespace checks are recorded in `evidence/01-understand/session-01.md`; the commit is in Git history.

**Remaining:** No human interviews, observed usage, official workshop materials, hosting credentials, API key, production architecture decision, or code. Next task is 02, PRD and scope prioritisation. Recommended effort: medium, subject to the actual available setting chosen by the operator.

## Session 02 — Plan

Created the v1 PRD with P0 acceptance criteria, P1/out-of-scope boundary, dependency order, risk priorities and five-day target. Added a judging matrix that marks unverified stages and product behavior as gaps. No new user validation or implementation occurred. Active exact model ID and reasoning effort remain unobservable. Next task: 03, design (recommended high effort). A read-only Node link/newline check initially found trailing blank lines in three new files; those were corrected, and the rerun passed. Secret-pattern scan returned no matches. No application tests apply to this documentation task.

## Session 03 — Design

Defined a PostgreSQL/Next.js monolith, single-user bearer-token private boundary, separate synthetic demo path, conversation API/schema, lifecycle and AI/evidence contracts, and security checks. ADR 001 records rejected alternatives. This is design, not a working implementation. The user authorized Sessions 02–05; explicit product-owner review of the access model remains outstanding before real-user release. Exact active model/effort unobservable. Next task: 04, scaffold (recommended medium effort). Documentation link/newline, secret-pattern and staged whitespace checks are recorded in the design evidence.

## Session 04 — Repository scaffold

Added a Next.js/TypeScript shell, locked npm dependencies, PostgreSQL conversation schema and migration command, health route, CI baseline, and two migration integration tests. `npm install --no-audit --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run verify` passed; verify ran 2 database tests. First local PostgreSQL start failed because the generic libpq `initdb` lacked its server binary; a PostgreSQL 16 binary was found. Sandbox shared-memory and socket access blocked normal invocations; an escalated temporary PostgreSQL 16 instance applied the migration and ran tests. The local production server returned HTTP 200 for `/` and `{"status":"up"}` for `/api/health` when run with local-port access. This is a scaffold, not a working commitment tracker. Active exact model/effort unobservable. Next task: 05, ingestion (recommended medium effort).

## Session 05 — Conversation ingestion

Implemented token-protected private import, metadata-only listing, detail retrieval, and audited pending-state metadata correction. Imports preserve UTF-8 source bytes as text (including BOM), derive display text for structured JSON, validate date/timezone and input size, and use a database uniqueness constraint for same-workspace duplicate detection. Unit and PostgreSQL integration tests cover validation, retry, authorization, cross-workspace ID access, correction, invalid encoding and file types. `npm run verify` passed lint, typecheck, 23 tests and build after a fixed-content BOM test was made unique across runs. A production HTTP smoke test returned 401 unauthorized, 201 created, 200 duplicate, 200 list/detail/correction, with matching IDs and preserved raw source. The API does not extract commitments or provide a public demo. Exact active model/effort unobservable. Next task: 06, extraction (recommended high effort).

## Session 06 — Extraction engine

Added exact synthetic fixtures, a fixture-only adapter, a configurable OpenAI Responses structured-output adapter, evidence/date/schema validation, pending candidate persistence, extraction runs and the processing route. `npm run db:migrate` applied migration 0002 on temporary PostgreSQL 16. `npm run verify` passed lint, typecheck, 30 tests and build, including unsupported evidence, refusal handling, exact fixture matching, retry idempotency and failed-run recording. No live API call was made because no key/model was provided. The active exact Codex model and effort are unobservable. Next task: 07, reconciliation (recommended high effort).

## Session 07 — Reconciliation

Added a commitment projection table, deterministic same-workspace/project match ranking, manual candidate link/unlink with audit, and candidate/match APIs. Suggestions never apply changes. `npm run db:migrate` applied migration 0003; `npm run verify` passed lint, typecheck, 35 tests and build, including similar but distinct titles, conflicting owners, cross-workspace rejection and audit idempotency. No lifecycle event was applied yet. Active exact model and effort unobservable. Next: 08, ledger (recommended high effort).

## Session 08 — Ledger and transitions

Added append-only source-backed events, transactional candidate approval and projection updates, candidate edit/reject audit, transition validation, commitment detail APIs, and ledger replay for repair. Migration 0004 applied. The first flagship integration run found that PostgreSQL `date` columns became JavaScript `Date` objects and shifted the displayed day; explicit date-only SQL casts fixed it. `npm run verify` then passed lint, typecheck, 41 tests and build. The five-conversation integration test produced one commitment with original 11 December date, accepted 14 December date, reported completion and accepted closure; the scope request was rejected as a promise. Out-of-order acceptance stayed pending until its proposal arrived. Additional lifecycle event types remain unimplemented. Active exact model/effort unobservable. Next: 09, UI (recommended medium effort).

## Session 09 — Synthetic demo UI

Added expiring, random-token browser demo sessions with separate workspaces, same-origin mutation checks, five-step fixture import, candidate review, and read-only dashboard, conversation, and source-backed timeline views. Migration 0005 applied. `npm run verify` passed lint, typecheck, 43 tests and build. A production HTTP smoke on localhost:3187 returned home 200, unauthenticated state inactive, bad origin 403, and completed all five import/review steps: one closed commitment, original 2026-12-11, current 2026-12-14, five events, no pending candidates. The UI handles the synthetic walkthrough; private imports and candidate edits remain API-only. No browser visual/accessibility inspection yet. Demo sessions expire after one day, but expired rows and synthetic workspaces are not purged. Exact runtime model/effort are unobservable. Next: 10, UI states/docs (recommended low effort).

## Session 10 — UI states and usage documentation

Added a keyboard skip link and active-navigation semantics, and documented setup, the five review decisions, expected state changes, and limitations in the README and demo guide. Browser inspection of the production build showed the landing page and desktop dashboard; a 390-pixel viewport inspection showed the responsive navigation and content, with DOM measurements reporting 390-pixel app and main widths. This is a basic manual check, not a WCAG audit or full browser end-to-end run. The UI already shows loading, empty, mutation error, success, and disabled action states. `DATABASE_URL=… npm run verify` passed lint, typecheck, 43 tests in 10 files, and build. Exact active model/effort remain unobservable. Next: 11, expanded tests and evaluation (recommended medium effort).

## Session 11 — Tests and frozen evaluation

Added expired-session, cross-workspace review, and concurrent import tests; a frozen matcher and exact-fixture holdout; and a reusable production HTTP smoke script. `DATABASE_URL=… npm run verify` passed lint, typecheck, 47 tests in 11 files, and build. The frozen matcher set reported 6/6 top-1 results and 0/2 false suggestions on two negative cases. The exact-fixture adapter rejected all four unseen phrasings by design (0/4 coverage); no live model precision/recall was measured because no API configuration was available. `DEMO_BASE_URL=http://localhost:3188 node scripts/smoke-demo.mjs` passed five imports, six review decisions, one closed commitment, and five grounded events with original 11 December and accepted 14 December deadlines. Review time and human usability are unmeasured. Exact active model/effort unavailable. Next: 12, controlled model comparison (recommended low and high paired runs).

## Session 12 — Controlled comparison

Recorded a frozen paired-run protocol in `evidence/05-test/session-12.md`. No low/high Codex or live extraction-model comparison was run: the exact active model ID and effort are unavailable, no paired runs are recorded, and no live API configuration was supplied. The operator was asked for actual settings. Session 11 single-configuration numbers are not a comparison. Next actionable task: 13, code/security review (recommended high effort).

## Session 13 — Code and security review

Inspected source, migrations, and tests; reproduced a high-severity pool-exhaustion failure from five simultaneous demo imports and a medium-severity timezone-only metadata inconsistency. Fixed demo import and extraction to share one locked transaction client, and required a matching timestamp when correcting timezone. Focused tests passed 15/15; `DATABASE_URL=… npm run verify` passed lint, typecheck, 49 tests in 11 files, and build. The review report is `evidence/06-review/session-13.md`. This is a self-review, not the independent reviewer required by the plan. Public demo rate limiting and cleanup, private retention, and live-model validation remain open. Next actionable task: 14, local release verification (recommended medium effort).

## Session 14 — Local release

Added a database connectivity readiness endpoint and local startup/recovery guide. `npm run db:migrate` exited 0 with no pending migrations; `DATABASE_URL=… npm run verify` passed lint, typecheck, 49 tests in 11 files, and build. A production server on localhost:3189 passed the reusable five-conversation HTTP smoke. When the disposable PostgreSQL server was stopped, `/api/ready` returned 503; after restart it returned 200. No external deployment or restore rehearsal occurred. The release is locally runnable but not approved for confidential or public production use. Next: 15, digest automation (recommended medium effort).

## Session 15 — Digest automation

Added one snapshot per workspace/date, reviewed-state digest classification, protected private/demo APIs, a demo Digest view, and a private CLI with bounded transient-failure retries. Migration 0006 applied. Focused tests passed 3/3; `DATABASE_URL=… npm run verify` passed lint, typecheck, 52 tests in 13 files, and build. The production HTTP smoke passed the full lifecycle plus a due-soon digest and idempotent retry. The private CLI created then reused the same 0-item run ID in a disposable local workspace; a wrong token failed with 401, and a local mock 503-then-200 sequence succeeded after exactly two calls. No scheduler, external notification, or remote execution was configured. Next: 16, evidence pack and release (recommended medium effort).

## Session 16 — Local evidence pack

Updated the evidence index and judging matrix, added local release notes and a submission checklist, and inspected the Review and Digest screens in the local production browser. Review visibly highlighted the original quotation; after approval, Digest showed one due-soon item for a `2026-12-10` run. Browser screenshots were viewed but not saved as standalone files. The pack links actual commands, tests, code review findings, local release checks, and known limits. This is not final competition submission or production readiness. Exact active model/effort remain unavailable. Next actionable work: independent review, public-demo abuse and retention controls, then paired model runs and a hosted release if credentials and owner decisions are supplied.

## Review remediation 01 — acceptance attribution and closed lifecycle

Inspected the existing source, migrations, tests, and architecture following the read-only production review. Fixed two reproduced acceptance defects: an explicit consultant speaker can no longer be approved as the recipient's deadline or completion acceptance, and a closed commitment cannot receive a late deadline revision. Speakerless acceptance requires explicit private API `recipientConfirmed: true`, with the human assertion recorded in the review audit. Accepted closure records the pending deadline proposal as superseded. Added unit and database regression coverage. The prior disposable PostgreSQL directory was gone, so a fresh PostgreSQL 16.14 cluster under `/tmp/commitmentos-pg16-review` was initialized; migrations 0001–0006 applied. `npx vitest run tests/unit/ledger.test.ts` passed 5/5; `DATABASE_URL=… npm run verify` passed lint, typecheck, 55/55 tests in 13 files, and build. The local production HTTP smoke passed five imports, six reviews, one closed commitment, five grounded events, and digest retry. The server and disposable database were stopped. See `evidence/06-review/remediation-01.md` for commands, decisions, and limits. Live-model claims, broader semantic evidence validation, DB event immutability, demo abuse/retention controls, and deployment remain open. Exact active model ID and reasoning effort: not available.
