# Working on CommitmentOS

Read `GOALS.md`, `PLAN.md`, and `PROGRESS.md` before changing code. Read the relevant product or architecture document for the task. The product is an evidence-backed record of commitments across conversations; preserving the distinction between a proposal, an agreement, reported completion, and accepted closure is its central rule.

## Workflow

- Take the next unfinished P0 task in `PLAN.md`. Keep each change small and independently verifiable.
- Inspect Git status before editing. Do not overwrite existing work, backdate commits, fabricate research or evaluation results, or publish private conversation data.
- Record material decisions, commands, observed results, limitations, and actual model settings when observable in `PROGRESS.md` and the relevant evidence stage. Use "not available" for unobservable telemetry.
- Before committing, inspect the diff, run relevant checks, verify no secrets are staged, and use a meaningful commit message. Do not push or deploy without authorization.

## Engineering boundaries

- Keep UI, application orchestration, domain rules, persistence, and AI providers separate. UI handlers must not own lifecycle transitions.
- Treat imported conversations and model output as untrusted. Validate inputs and supporting quotations. Never infer an unknown owner, recipient, date, or acceptance.
- Human review is required for ambiguous matching and consequential changes. Preserve original deadlines and source evidence in an append-only history. Retries must not create duplicate events.
- Scope data access to its workspace. Keep API keys server-side and never send external follow-ups without explicit human approval.
- Add tests for behavior and failure cases. Do not weaken checks to make a build pass.

`PLAN.md` defines the delivery order; `docs/product/problem-discovery.md` records current hypotheses. Architecture choices remain provisional until the Design stage.

Current commands: `npm run dev`, `npm run db:migrate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, and `npm run verify`. Database integration tests require `DATABASE_URL` and a migrated PostgreSQL database.
