# CommitmentOS

**Every promise. Accounted for.**

This is an early development build. The intended product tracks evidence-backed commitments across conversations. Private conversation import works through an authenticated API. Extraction, reconciliation, review, dashboard, public demo, and digest do not yet exist. See [progress](PROGRESS.md) and the [evidence index](evidence/README.md) for observed status.

## Local setup

Requires Node 24 and PostgreSQL. Create a PostgreSQL database, copy `.env.example` to `.env.local`, replace every example secret, then run:

```sh
npm ci
npm run db:migrate
npm run dev
```

Next.js loads `.env.local` for the app. The migration CLI reads `DATABASE_URL` from the shell, so export it or prefix the command when running migrations. The private API is disabled unless `DATABASE_URL`, `WORKSPACE_ID`, and a strong `WORKSPACE_TOKEN` are configured. Do not put real conversation data in this repository. `GET /api/health` reports process availability only.

Quality checks: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`; `npm run verify` runs them together. Database-backed integration tests require `DATABASE_URL`. CI provides PostgreSQL. Do not interpret a successful shell build as proof that the planned product features work.

## Private conversation API

Set `WORKSPACE_TOKEN` to at least 32 characters and `WORKSPACE_ID` to a server-side UUID. All `/api/conversations` routes require `Authorization: Bearer <WORKSPACE_TOKEN>`. The token is for one private operator; do not put it in public browser code. There is no public import UI yet.

`POST /api/conversations` accepts `application/json` with `sourceType`, `title`, `project`, `participants`, `conversationAt` (ISO timestamp with offset), `timezone` (matching IANA zone), and `content`. Supported source types are `transcript`, `email`, `chat`, `whatsapp`, and `json`. For `json`, content must be a string containing a `messages` array of `{speaker,text}` objects. Multipart import accepts the same metadata fields and one UTF-8 `.txt` or `.json` file named `file`; `participants` is a JSON array string. The body limit is approximately 1 MiB plus metadata. Original text is preserved. Same-workspace duplicate content returns HTTP 200 with `duplicate: true`; a new import returns 201 and begins with `pending` status.

`GET /api/conversations` lists metadata without raw text. `GET /api/conversations/:id` returns the source and derived display text. `PATCH /api/conversations/:id` accepts changed title, project, participants, conversation timestamp, or timezone while status is `pending`; it writes an audit record and never alters the original source or hash. Processing, deletion, WhatsApp message normalization, and demo-mode import are future tasks. Avoid importing confidential conversations until retention and real-user access have been reviewed.
