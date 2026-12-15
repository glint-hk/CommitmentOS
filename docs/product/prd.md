# CommitmentOS v1 PRD — 15 December 2026

Status: product-owner brief translated into an implementation scope. User demand, workflow fit, and pricing remain unvalidated. The product-owner checkpoint uses the defaults below until corrected.

## Audience and outcome

The initial user is a consultant or project manager in a small project team. They need to see the current agreement and the source of every change after conversations arrive from different channels. Success is a three-minute, credential-free synthetic demo of the five-conversation pricing-analysis scenario. The demo must distinguish a requested change from an accepted one, and a delivery claim from accepted closure.

## P0 user journeys and acceptance criteria

| ID | Journey | Acceptance criterion |
|---|---|---|
| I1 | Import pasted transcript, email/chat text, TXT, WhatsApp TXT, or demo JSON | Preserve exact UTF-8 source, date/timezone, source type, title, participants and project; validate size/type; detect same-workspace duplicate by content hash; never process an invalid import |
| I2 | Correct conversation metadata | Authorized user can amend title, participants, project, date or timezone without altering original text; a correction is auditable |
| E1 | Extract candidate events | Structured output has exact source quotation and offsets; unsupported evidence is rejected or flagged; missing owner, recipient or deadline stays null |
| R1 | Reconcile across conversations | Retrieve same-workspace candidates, rank conservatively, explain suggested link; ambiguous matches require selection; similar titles alone do not merge |
| L1 | Review and apply lifecycle events | Explicit acceptance is required for changed deadlines and closure; accepted events append to an immutable ledger; state projection can be rebuilt; retries do not duplicate events |
| U1 | Inspect work | Review inbox, commitment detail with complete evidence timeline, and dashboard based only on accepted records are usable on desktop and phone |
| A1 | Accountability digest | Due-soon, overdue and pending-acceptance items generate an idempotent in-app digest; manual run is protected; no message is transmitted externally |
| D1 | Demonstrate | Five fixtures imported separately lead to one commitment with original Friday date, proposed and accepted Monday date, reported completion and accepted closure; duplicate and out-of-order imports are safe |
| Q1 | Verify | Unit, database integration, end-to-end, security and held-out evaluation results are recorded with real commands, samples and failures |

No candidate counts toward confirmed accountability metrics. Date-only deadlines use the workspace timezone and 23:59:59 local time; vague dates remain unresolved. Demo fixtures are visibly synthetic and cannot be used as a silent fallback for arbitrary text.

## Delivery order and dependencies

1. Freeze the five fixtures, event vocabulary, schema, access boundary and review rules.
2. Establish a runnable application and migration path.
3. Implement import with duplicate detection and metadata correction (I1–I2).
4. Implement extraction and evidence validation (E1), then reconciliation (R1).
5. Implement ledger and review workflow (L1); wire the UI (U1); add digest (A1).
6. Verify the scenario and failure cases (D1–Q1), review, and release.

Sessions 02–04 target Day 1, 05–08 Day 2, 09–10 Day 3, 11–13 Day 4, and 14–16 Day 5. This is a schedule target, not evidence of work completed.

## Boundaries and risks

P1: follow-up drafting, advanced filters, richer charts, export and dependency visualization. Out of scope: live Gmail/Slack/WhatsApp integrations, autonomous sending, billing, native mobile apps and enterprise administration. The highest risks are false merges, unsupported evidence, misclassified acceptance, private data exposure and a five-day scope overrun. Favor conservative review and the runnable vertical slice if time slips. See `docs/product/problem-discovery.md` for the initial risk table.

## Decision defaults awaiting owner input

Public synthetic demo plus private single-user workspace; India timezone for the demo; no real client data in public fixtures; server-side AI key only. Real user observations, hosting/API credentials, and official competition workshop materials are unavailable. The brief's evaluation thresholds are targets, never observed results.
