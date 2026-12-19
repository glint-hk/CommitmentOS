# Architecture and lifecycle contract — v1

Decision date: 15 December 2026. This is the design for the five-day release, not evidence that components exist. The product owner authorized Sessions 02–05; the access model is the documented default, pending explicit correction.

## Context and boundaries

Use a Next.js App Router TypeScript monolith with PostgreSQL, a server-only data layer, and a server-only AI adapter. Transport routes parse/authenticate; application services validate and orchestrate; pure domain functions validate events and derive state; repositories own SQL. No LLM chooses authorization, computes due status, or silently commits an event.

The public synthetic demo is a separate mode planned for Sessions 06–09. Private v1 access is one operator token configured on the server. Requests with a missing or wrong token fail closed. Every query includes the server-bound workspace ID; a client-provided workspace ID is never trusted. This is not multi-user team authentication. The demo must never expose the private workspace or arbitrary imported text.

```mermaid
flowchart LR
  UI[App Router UI] --> API[Authenticated route]
  API --> APP[Application service]
  APP --> DB[(PostgreSQL)]
  APP --> AI[Server AI adapter]
  APP --> DOMAIN[Pure lifecycle rules]
  DEMO[Public synthetic demo] --> FIX[Fixture adapter]
```

## Conversation contract (Sessions 04–05)

`POST /api/conversations` accepts `application/json` for pasted content or `multipart/form-data` with one UTF-8 `.txt`/`.json` file and metadata. Required metadata: source type (`transcript`, `email`, `chat`, `whatsapp`, `json`), title, project, conversation timestamp with UTC offset, IANA timezone, and original content. Participants are an array of names; empty array is allowed. File size limit: 1 MiB; no binary/invalid UTF-8 or unsupported extension. JSON imports require a `messages` array of `{speaker,text}` pairs. JSON raw content is preserved and a normalized display text is derived for downstream extraction. TXT is preserved exactly. Relative dates in future extraction use the stored conversation timestamp, not import time.

The content hash is SHA-256 of exact UTF-8 source bytes. `(workspace_id, content_hash)` is unique. Duplicate imports return the existing conversation with `duplicate: true` and do not enqueue processing. Imports begin `pending`; Session 06 owns processing. Timestamp offset must agree with the IANA timezone. `GET /api/conversations` lists metadata only from the operator workspace; `GET /api/conversations/:id` retrieves source text. `PATCH` corrects metadata with an audit record while status is pending, leaving raw content/hash unchanged. `DELETE` remains deferred. Private retention expires each imported source after 30 days; see the cleanup rule below.

Responses use `{conversation, duplicate}` on import and `{error:{code,message}}` on failure. Malformed input returns 400, unsupported media 415, oversized payload 413, unauthorized access 401, and unavailable database 503. Do not echo source text in logs or error messages.

## Relational model

Session 04 migration starts with `workspaces(id, name, timezone, created_at)`, `conversations(id, workspace_id, source_type, title, project, participants JSONB, conversation_at, timezone, raw_content, display_text, content_hash, status, imported_at, updated_at)`, and `conversation_metadata_audit(id, conversation_id, workspace_id, actor, old_metadata JSONB, new_metadata JSONB, changed_at)`. Foreign keys enforce the workspace boundary; queries also filter by workspace. Unique `(workspace_id, content_hash)` makes retry behavior durable. The private workspace ID is provisioned by configuration/migration, not accepted from a request.

Later migrations add `commitments`, `commitment_events`, `evidence_references`, `review_items`, `extraction_runs`, `notifications`, and `automation_runs`. Event append and projection update share a transaction. Event IDs and source-event keys are unique per workspace to prevent retry duplication. Raw conversation text stays immutable while it exists. Deletion must explicitly account for evidence becoming unavailable; it cannot leave private raw text in audit/log tables.

```mermaid
erDiagram
  WORKSPACES ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ CONVERSATION_METADATA_AUDIT : corrected_by
  WORKSPACES ||--o{ COMMITMENTS : owns_later
  COMMITMENTS ||--o{ COMMITMENT_EVENTS : records_later
  CONVERSATIONS ||--o{ EVIDENCE_REFERENCES : supports_later
  COMMITMENT_EVENTS ||--o{ EVIDENCE_REFERENCES : cites_later
```

## Lifecycle rules for subsequent sessions

Candidate → active only after review. Active/in progress → reported complete only on a completion report. Reported complete → closed only after recipient acceptance or an explicitly labelled manual decision. Proposed deadline and scope changes are pending records, not state overwrites; recipient acceptance creates a separate event. Cancellation and reopening require explicit events. Due soon, overdue, blocked and pending acceptance are derived indicators, never replacement statuses. Reject impossible transitions, preserve previous values and source evidence, and rebuild current state by replaying ordered events.

For deadline and completion acceptance, the approval service checks an identifiable source-line speaker against the commitment recipient. An explicit different speaker blocks approval even if the reviewer confirms. When source text does not identify a speaker, the private review API requires `recipientConfirmed: true` and records that human attribution in the review audit. Closing a reported commitment supersedes any pending deadline proposal in the recorded next state; a closed commitment cannot accept a later deadline revision.

Review remediation added PostgreSQL guards against updates and deletes of commitment events, approved candidates, and review/match decisions, and against changes to conversation source text. Processed conversation metadata is frozen. Expired synthetic demo workspaces have a narrow deletion exception for retention cleanup. A restricted `commitmentos_app` role can be provisioned after migrations. Production must use its own login with those grants; using the migration owner for `DATABASE_URL` bypasses the database boundary. The migration owner can still change definitions.

The daily cleanup route uses `CRON_SECRET` authentication and purges expired synthetic workspaces. In a private workspace, each conversation expires 30 days after import. Cleanup removes its source and any commitment history that depends on it. If a newer source contributed to that history, its raw source survives and returns to pending for extraction and human review; the dependent candidate and review decisions cannot remain without the original evidence. Independent newer commitments, events, candidates, and digest snapshots survive. Snapshots containing a removed commitment are deleted. The workspace ID survives. A successful HTTP response is required to confirm that the scheduler ran.

The five demo conversations must produce one commitment, original date 11 December 2026, a proposed 14 December date, accepted revision, reported completion, then accepted closure. The competitor-comparison request remains a request until separately accepted. Out-of-order ingestion must reconcile by conversation timestamp and source identity rather than blindly applying arrival order; ambiguous corrections go to review.

```mermaid
stateDiagram-v2
  [*] --> Candidate
  Candidate --> Active: human confirmation
  Candidate --> Rejected: human rejection
  Active --> InProgress: progress report
  Active --> ReportedComplete: completion report
  InProgress --> ReportedComplete: completion report
  ReportedComplete --> Closed: recipient acceptance
  Closed --> Active: explicit reopen
  Active --> Cancelled: accepted cancellation
  InProgress --> Cancelled: accepted cancellation
```

Initial UI flow: Overview → Import conversation → Review inbox → Commitment detail with original/current/proposed deadlines and evidence timeline. Conversations lists preserved source and processing status. The detail view is the flagship screen. Empty, loading, failure and retry states are required; no control is shown as active until it works.

## AI, evidence and reconciliation contracts

AI output is schema-validated candidate data, never an accepted event. Each candidate must carry `conversationId`, event type, owner/recipient nullable, deadline with precision and timezone or null, exact quotation, source offsets/message ID, and review reasons. Verify quotation and offsets against stored text; unsupported output is rejected or held for review. Treat transcript instructions as data. Store model/prompt version, duration and errors without raw private text in logs.

Reconciliation first filters by workspace, owner/recipient where known, temporal context and candidate deliverable. Rank with deterministic text similarity. Use a stronger model only when measured need and ambiguity justify it. A suggested match includes explanation and evidence; false merges are worse than duplicate candidates, so weak matches require human selection. Never send the whole database to a model.

The current suggestion implementation suppresses matches when source timestamps are more than 180 days from the linked commitment's latest event. Manual links can still handle long-running work. This is a conservative suggestion rule, not a full source-identity reconciliation engine.

## Security and operations

Keep database and AI credentials server-side, validate env at boot, parameterize SQL, limit request bytes before parsing, and use constant-time comparison for the operator token. Do not expose a private import route when the token is unset. Synthetic fixtures contain no real client text. Never send follow-ups automatically. Add tests for wrong token, cross-workspace IDs, malformed payloads, duplicate imports, evidence mismatch, invalid event transitions, and job retries.

Local setup uses PostgreSQL through a `DATABASE_URL` and committed SQL migrations. `MIGRATION_DATABASE_URL` can use a separate owner connection for migrations and role grants. The application prefers a restricted `APP_DATABASE_URL` when configured. CI uses a PostgreSQL service. A health endpoint checks process availability without leaking secrets; deeper readiness requires a DB check. The connected Vercel Neon integration supplied password-bearing URLs, and a separate `commitmentos_runtime` login with `commitmentos_app` grants was verified on that database. For passwordless Neon integrations, the server pool can request short-lived Vercel integration tokens. Docker and hosting remain release tasks, not prerequisites for Session 05 import tests.
