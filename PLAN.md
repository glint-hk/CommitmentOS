# Delivery plan

This is the task order for the 15–19 December 2026 window. The eight stage names are provisional until official workshop material is provided: Understand, Plan, Design, Build, Test, Review, Deploy, Automate. P0 protects the five-conversation lifecycle and a runnable release; P1 is deferred when time is tight.

| ID | Stage | P0 task and acceptance gate | State |
|---|---|---|---|
| 01 | Understand | Establish problem hypothesis, users, jobs, journey, alternatives, research questions, edge cases, risks, architecture options, and evidence strategy without inventing validation | Complete as hypothesis; validation pending |
| 02 | Plan | Write PRD, scope exclusions, acceptance criteria, dependency map, five-day backlog, and judging matrix | Complete |
| 03 | Design | Specify access model, domain events/transitions, persistence, reconciliation, AI/evidence contracts, UX flow, security boundaries, and ADRs; obtain product-owner checkpoint | Complete with default access model; owner review pending |
| 04 | Build | Scaffold TypeScript application, database migrations, commands, configuration, and CI baseline | Complete |
| 05 | Build | Import pasted text, TXT, and demo JSON with metadata, duplicate detection, and preserved originals | Complete for private API; demo UI and processing pending |
| 06 | Build | Extract structured candidate events with source validation, date handling, and fixture/live adapters | Exact fixtures and conservative model-field holds verified locally; live API unverified |
| 07 | Build | Reconcile within a workspace, prioritize avoiding false merges, and permit manual correction | Workspace/time-filtered suggestions and manual link API verified; full source-identity reconciliation pending |
| 08 | Build | Append accepted events, validate transitions, atomically project state, and rebuild safely | Flagship lifecycle and DB evidence guards verified; additional event types pending |
| 09 | Build | Deliver import, review inbox, commitment detail/evidence timeline, and data-backed dashboard | Complete for synthetic demo; private import remains API-only |
| 10 | Build | Complete routine UI states, accessibility basics, and usage documentation | Complete for synthetic demo; formal accessibility audit pending |
| 11 | Test | Run unit/integration/end-to-end/security tests and held-out evaluation; fix observed failures | Complete locally; live-model and human-review metrics unavailable |
| 12 | Test | Compare Codex effort configurations and runtime model configurations on controlled, identical inputs | Protocol recorded; paired runs blocked by unobservable settings and no live API configuration |
| 13 | Review | Obtain independent diff-based security/code review; fix and verify material findings | Assistant-led skeptical review and hardening recorded; 30-day per-conversation retention implemented and verified locally; external human reviewer pending |
| 14 | Deploy | Verify build, runnable release, health/smoke checks, and recovery instructions; deploy if authorized and available | Neon-backed Vercel production deployed; hosted readiness and five-conversation smoke passed; restore rehearsal pending |
| 15 | Automate | Execute idempotent digest job with authentication, retry handling, and observed run evidence | Local authenticated digest/retries verified; daily cleanup cron deployed but no scheduled execution observed |
| 16 | Release | Finish evidence index, actual screenshots, scripts, limitations, release notes, and submission checklist | Local pack complete; exportable screenshots and final submission pending |

**Day allocation:** Day 1: 01–04; Day 2: 05–08; Day 3: 09–10; Day 4: 11–13; Day 5: 14–16. This is a target, not a claim of elapsed work.

**Dependencies:** 02 uses 01; 03 uses 02; 04 uses 03; ingestion and the ledger precede full reconciliation; the review UI depends on candidate events and domain transitions; tests and evidence start with each feature, even though Session 11 expands them. Deployment and automation require a verified core.

**P1 after P0 reliability:** follow-up drafting, richer analytics, search/filtering, export, dependency visualization, and more import formats. **Out of scope:** live communication integrations, autonomous sending, meeting bots, billing, enterprise SSO/administration, and native mobile apps.

**Current next actionable task:** Confirm an actual scheduled cleanup run with the per-conversation policy, then perform an independent human security review and restore rehearsal. The Neon-connected hosted five-conversation smoke passed before retention migration 0013. Session 12 paired runs need actual model/effort settings and an authorized live API evaluation. Session 16 needs exportable screenshots and official submission requirements.
