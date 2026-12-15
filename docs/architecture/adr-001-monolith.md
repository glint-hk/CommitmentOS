# ADR 001 — Monolith and private access boundary

Status: accepted for the v1 build, 15 December 2026.

**Decision:** Use one Next.js/TypeScript application with PostgreSQL. Private import routes use a server-configured single-user bearer token and a server-bound workspace ID. Public demo behavior will be isolated and restricted to labelled synthetic fixtures. This is a competition MVP access boundary, not team-grade authentication.

**Why:** A single service reduces delivery and deployment coordination. PostgreSQL gives transactions and uniqueness constraints needed for event/projection integrity and idempotent imports. Binding the workspace server-side avoids trusting a browser-supplied identifier. We can test these controls before any private UI exists.

**Alternatives:** An embedded database simplifies local setup but weakens the planned hosted path; split frontend/API services add coordination cost; full Supabase Auth or team invitations add setup and user management beyond this release. Reconsider authentication before onboarding real teams.

**Consequences:** Local development needs PostgreSQL. A token is less usable than a real sign-in flow and must be stored securely; do not embed it in public frontend code. Public demo writes require separate isolation rules before implementation. Hosting and data deletion need explicit review before production use.
