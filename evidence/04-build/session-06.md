# Session 06 — Extraction

Date: 15 December 2026, Asia/Kolkata. Objective: generate pending, evidence-backed candidate events from stored conversations. No event is accepted automatically.

Changes: migration 0002 for candidate events and extraction runs; five exact synthetic fixtures; fixture and OpenAI adapters; structured-output contract; quote/offset and date validation; authenticated processing endpoint. The OpenAI request uses the Responses API `text.format` JSON schema documented in the [official guide](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses). Refusal/incomplete responses fail closed. Prompt text is versioned in source and described in `docs/architecture/extraction-prompt.md`.

Observed: `npm run db:migrate` applied 0002; `npm run verify` passed lint, typecheck, 30 tests across five files and build against the temporary PostgreSQL instance. The staged diff was inspected before commit. No live OpenAI API call or model-quality claim was made; tests mocked the API response. Actual Codex model ID and effort were not observable.

Limits: processing killed mid-flight can leave a `processing` row requiring recovery logic; live API accuracy and cost need held-out evaluation. Demo adapter refuses arbitrary text and is not a general extractor.
