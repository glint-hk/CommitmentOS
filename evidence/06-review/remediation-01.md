# Review remediation 01 — recipient acceptance and closed deadlines

Date: 19 December 2026. Scope: two reproduced high-impact lifecycle defects from the source-based production review. The review was independent of implementation summaries; it was not an external human audit.

## Findings and decisions

- Before this change, `reviewCandidate` checked quote offsets but did not check who spoke an acceptance. A candidate quoting `Consultant: Monday is fine.` could be approved as the client's deadline acceptance. Acceptance now checks a recognized line speaker against the existing commitment recipient. An explicit other speaker is rejected. If source attribution is absent, the private API requires `recipientConfirmed: true` and records `human_confirmed` in `candidate_review_decisions.next_value`. This remains a human assertion, not cryptographic proof of authorship.
- Before this change, a pending proposal could survive accepted closure, after which `DEADLINE_ACCEPTED` changed the closed commitment's due date. Closure now records that the pending proposal is superseded by clearing `proposedDueDate`; deadline acceptance rejects closed commitments.
- The existing event and audit tables support these rules; no migration was needed. The five-conversation fixture still uses source-speaker attribution for recipient acceptance.

## Commands and observed results

- `git status --short --branch`: clean `main` at the start; no existing worktree changes.
- `npx vitest run tests/unit/ledger.test.ts`: 5/5 passed.
- An attempt to restart the prior disposable PostgreSQL cluster failed because its `/tmp` directory no longer existed. A fresh PostgreSQL 16.14 cluster was initialized under `/tmp/commitmentos-pg16-review` and started on port 55439.
- `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run db:migrate`: migrations 0001–0006 applied.
- `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run verify`: lint, typecheck, 55/55 tests in 13 files, and production build passed. The ledger integration test rejected an explicit consultant speaker even with reviewer confirmation, left the candidate pending and deadline unchanged, then required and audited human confirmation for a speakerless source. The existing five-conversation integration and demo tests passed.
- `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run start -- -p 3192` followed by `DEMO_BASE_URL=http://localhost:3192 node scripts/smoke-demo.mjs`: passed five imports, six review decisions, one closed commitment, five source-grounded events, and an idempotent protected digest. The local server and disposable database were stopped afterward.
- Diff inspection found that a speaker label absent from imported participant metadata could reach the human-confirmation branch. The check was tightened to reject any explicit different `Name:` prefix. The disposable database was restarted and the same `DATABASE_URL=… npm run verify` gate passed again: lint, typecheck, 55/55 tests, and build. The database was stopped again.

## Limits and remaining review work

- Speaker recognition currently uses a participant-style `Name:` line prefix. Speakerless emails and transcripts require an explicit private API reviewer assertion; the synthetic demo fixtures have known prefixes. No live model extraction or human usability study was run.
- Histories created by the old code with a closed commitment and a pending deadline proposal may fail strict replay under the corrected transition rule. No existing production database was inspected or migrated.
- This patch does not validate model-inferred owner, recipient, or date against the whole source; it does not enforce database-level event immutability or implement public-demo abuse/retention controls. These remain production blockers.
- Exact active model ID and reasoning effort: not available from this runtime.
