# CommitmentOS

**Every promise. Accounted for.**

This is an early development build. The synthetic five-conversation demo, dashboard, review inbox, evidence timeline, and in-app digest run locally. Private import, extraction, match suggestions, reviewed flagship lifecycle events, and a protected digest API also work. See [progress](PROGRESS.md), the [demo guide](docs/demo-guide.md), and the [evidence index](evidence/README.md) for observed status.

## Local setup

Requires Node 24 and PostgreSQL. Create a PostgreSQL database, copy `.env.example` to `.env.local`, replace every example secret, then run:

```sh
npm ci
npm run db:migrate
npm run dev
```

Next.js loads `.env.local` for the app. The migration CLI reads `MIGRATION_DATABASE_URL` (or `DATABASE_URL`) from the shell. Run `npm run db:provision-app-role` with an owner `MIGRATION_DATABASE_URL` after migrations, then create a login granted `commitmentos_app` and set its URL as `APP_DATABASE_URL`. The application prefers `APP_DATABASE_URL`; `DATABASE_URL` remains the fallback. The synthetic demo needs a database; on Vercel, set a 32-character or longer `DEMO_RATE_LIMIT_KEY`. The private API also needs `WORKSPACE_ID` and a strong `WORKSPACE_TOKEN`. Do not put real conversation data in this repository. `GET /api/health` reports process availability only; `/api/ready` checks the database.

Quality checks: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`; `npm run verify` runs them together. Database-backed integration tests require `DATABASE_URL`. CI provides PostgreSQL. Live extraction uses `AI_PROVIDER=gemini` with server-side `GEMINI_API_KEY` and an explicitly chosen `GEMINI_MODEL`, or the default OpenAI adapter. No live extraction accuracy is claimed.

For a production-mode local start, database readiness check, synthetic HTTP smoke, and recovery limits, follow the [local release guide](docs/local-release.md).

## Synthetic walkthrough

Open `/` after starting the app, choose **Try the live demo**, then import each of the five bundled conversations. Review each highlighted candidate. For deadline and completion changes, choose the existing pricing-analysis commitment before approving. Dismiss the competitor-comparison request: it is not a confirmed promise. The final timeline should show five accepted events, an original 11 December 2026 deadline, an accepted 14 December deadline, and closed status. The dashboard counts reviewed records only. **Start fresh** creates a new isolated browser workspace. Demo sessions expire after 24 hours. New-session requests are limited to 30 per minute, 200 active sessions globally, and five per client address per hour when the trusted Vercel address header and `DEMO_RATE_LIMIT_KEY` are available. Accepted starts remove up to 25 expired synthetic workspaces. The Vercel daily cron route requires `CRON_SECRET`; it clears remaining expired demo sessions and, when `WORKSPACE_ID` is set, applies the 30-day private workspace retention rule. See the [step-by-step guide](docs/demo-guide.md).

The **Digest** view generates a dated in-app snapshot of due-soon, overdue, and pending-acceptance items from reviewed commitments. A second run for the same workspace and date reuses the saved snapshot. It sends no email or other external message. For the private workspace, `GET /api/digest` lists runs and authenticated `POST /api/digest` accepts `{"forDate":"YYYY-MM-DD"}` or `{}` for the workspace's current date. `DIGEST_BASE_URL=http://localhost:3000 WORKSPACE_TOKEN=... npm run digest:run` invokes that protected endpoint with bounded retries for transient failures. `DIGEST_DATE` optionally sets the date. Schedule that command using a trusted scheduler only after production access, retention, and monitoring are configured.

## Private conversation API

Set `WORKSPACE_TOKEN` to at least 32 characters and `WORKSPACE_ID` to a server-side UUID. All `/api/conversations` routes require `Authorization: Bearer <WORKSPACE_TOKEN>`. The token is for one private operator; do not put it in public browser code. There is no public import UI yet.

`POST /api/conversations` accepts `application/json` with `sourceType`, `title`, `project`, `participants`, `conversationAt` (ISO timestamp with offset), `timezone` (matching IANA zone), and `content`. Supported source types are `transcript`, `email`, `chat`, `whatsapp`, and `json`. For `json`, content must be a string containing a `messages` array of `{speaker,text}` objects. Multipart import accepts the same metadata fields and one UTF-8 `.txt` or `.json` file named `file`; `participants` is a JSON array string. The body limit is approximately 1 MiB plus metadata. Original text is preserved. Same-workspace duplicate content returns HTTP 200 with `duplicate: true`; a new import returns 201 and begins with `pending` status.

`GET /api/conversations` lists metadata without raw text. `GET /api/conversations/:id` returns the source and derived display text. `PATCH /api/conversations/:id` accepts changed title, project, participants, conversation timestamp, or timezone while status is `pending`; it writes an audit record and never alters the original source or hash. A timezone change requires a matching timestamp in the same request. Deletion and WhatsApp message normalization are future tasks. The public demo imports only exact bundled fixtures through separate routes. Avoid importing confidential conversations until retention and real-user access have been reviewed.

`POST /api/conversations/:id/process` accepts `{"mode":"demo"}` or `{"mode":"live"}` with the same operator token. Demo mode processes only the five exact synthetic fixtures in `src/demo/fixtures.ts`. Live mode requires server-side `OPENAI_API_KEY` and `OPENAI_MODEL`. It uses the OpenAI Responses API structured-output format, then checks schema, dates, and exact evidence offsets before storing pending candidates. For live output, owner, recipient, and due date claims absent from the exact supporting quote are held as null with review reasons. A non-null model field requires explicit source confirmation at approval. Relative dates without a literal ISO date in the quote need human correction. No candidate is an accepted commitment. The live API path has not been tested with a real key.

`GET /api/candidates` lists pending and reviewed candidates. `GET /api/candidates/:id/matches` offers at most five ranked, same-workspace and same-project suggestions. `POST /api/candidates/:id/matches` with `{"commitmentId":"<uuid>"}` links a pending candidate, or `null` unlinks it; both changes are audited. Suggestions never auto-merge records.

`PATCH /api/candidates/:id` edits a pending candidate's title, owner, recipient, or date with an audit record. `POST /api/candidates/:id/review` accepts `{"action":"approve"}` or `{"action":"reject"}`. Live candidates with retained model fields require `"sourceFieldsConfirmed":true` on approval; speakerless recipient acceptance additionally requires `"recipientConfirmed":true`. Updating an existing commitment requires a manual link first. Approval validates the transition and source quote, appends an event, and updates the current state in one database transaction. A request for extra scope cannot be approved as an accepted promise. `GET /api/commitments` lists reviewed commitments; `GET /api/commitments/:id` returns the full source-backed timeline. The demo UI exercises these review rules, while private candidate editing remains API-only.
