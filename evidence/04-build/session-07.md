# Session 07 — Reconciliation

Date: 15 December 2026, Asia/Kolkata. Added workspace/project-filtered candidate retrieval, deterministic title-token/party ranking, up to five explained suggestions, and audited manual link/unlink. No suggestion automatically merges or changes a commitment.

`npm run db:migrate` applied migration 0003. `npm run verify` passed lint, typecheck, 35 tests across seven files and build; relevant cases exclude different projects, conflicting owners and similarly named distinct work, and reject links to another workspace. The staged diff was inspected before commit. No model-based reconciliation or held-out precision result is claimed. Exact Codex model and effort are not observable.

Current commitments table is a projection foundation; no reviewed lifecycle event has created a commitment yet. Session 08 wires candidate approval to the event ledger.
