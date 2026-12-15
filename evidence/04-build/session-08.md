# Session 08 — Event ledger

Date: 15 December 2026, Asia/Kolkata. Implemented reviewed event append and current-state update in one transaction. Every accepted event cites its conversation, candidate quotation and offsets, actor, previous and next state. Pending proposals do not overwrite accepted deadlines; reported completion requires separate closure acceptance. The replay function revalidates each transition and repairs projection drift under lock.

`npm run db:migrate` applied 0004. The first integration run failed because the PostgreSQL date parser returned a JavaScript `Date` and shifted the date-only commitment by timezone. SQL date-only casts resolved the observed failure. Final `npm run verify` passed lint, typecheck, 41 tests across nine files, and build. The flagship integration test passed all five separate imports, revision/closure gates, evidence timeline, duplicate approval, projection rebuild and an out-of-order acceptance. Staged diff inspection follows before commit.

Limits: only the flagship lifecycle events are implemented; cancellation, reopening, scope acceptance and dependency events are pending. No real user or live model has verified this flow. Active exact Codex model and effort are not observable.
