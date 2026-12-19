# Codex Evidence Pack

This index links observed local artifacts for the competition. It is not a final submission. Official intermediate stage names and evidence requirements have not been supplied; the mapping below is provisional. See the [submission checklist](submission-checklist.md) and [release notes](../docs/release-notes.md) for blockers.

The [Codex activity pack](codex-pack/README.md) indexes locally recorded chat times, model/effort, token usage, tool calls, session hashes, and commits. Its full user/assistant transcript is stored locally outside Git for review before any publication.

| Stage | Expected evidence | Current status |
|---|---|---|
| 1 Understand | Problem, users, hypotheses, interview guide, risks | [Session 01](01-understand/session-01.md); no interviews |
| 2 Plan | PRD, backlog, criteria, dependency/risk map | [Session 02](02-plan/session-02.md), [PRD](../docs/product/prd.md), [judging matrix](judging-matrix.md); owner review pending |
| 3 Design | ADRs, schema, lifecycle, contracts, security | [Session 03](03-design/session-03.md), [system design](../docs/architecture/system.md), [ADR 001](../docs/architecture/adr-001-monolith.md); owner review pending |
| 4 Build | Incremental commits and working features | [Scaffold](04-build/session-04.md), [ingestion](04-build/session-05.md), [extraction](04-build/session-06.md), [reconciliation](04-build/session-07.md), [ledger](04-build/session-08.md), [demo UI](04-build/session-09.md), [usage and UI states](04-build/session-10.md), [demo bookmarks](04-build/bookmarks.md) |
| 5 Test | Tests, evaluation, actual results | [Session 11](05-test/session-11.md); [Session 12 protocol](05-test/session-12.md), paired runs pending |
| 6 Review | Independent findings and verified fixes | [Session 13](06-review/session-13.md), [acceptance remediation](06-review/remediation-01.md), [skeptical review and plan audit](06-review/remediation-02.md), [production controls](06-review/remediation-03.md), [per-conversation retention](06-review/remediation-04.md); external human reviewer pending |
| 7 Deploy | Verified release and smoke tests | [Session 14 local release](07-deploy/session-14.md), [hosted release verification](06-review/remediation-03.md); restore rehearsal pending |
| 8 Automate | Executed digest and CI evidence | [Session 15 local digest](08-automate/session-15.md); scheduled cleanup execution unverified |

[Session 16](09-release/session-16.md) records the final local evidence boundary. Browser screenshots were inspected but no standalone image files were saved. CI is configured in the repository; a remote CI result has not been observed.

Every future record should state task ID, date, objective, actual commands/results, files changed, decisions, limitations, human input, commit, and model/effort only when observable. Do not publish private prompts, hidden reasoning, secrets, or client conversations.
