# CommitmentOS goals

**Tagline:** Every promise. Accounted for.

## Problem and intended user

Small consulting and project teams make commitments across meetings, email, and chat. Revisions and completion claims can become detached from the original agreement. Our initial user hypothesis is a consultant or project manager who needs to answer who promised what, to whom, by when, what changed, and what supports the current status. No user interviews or observed usage have yet validated this hypothesis.

## Five-day outcome

Deliver a runnable, clearly labelled synthetic demonstration in which five separately imported conversations produce one auditable commitment history: initial Friday deadline, proposed Monday revision, recipient acceptance, reported completion, and accepted closure. A request for added scope must not silently become a promise. Duplicate and out-of-order imports must not corrupt the history.

The release must include human review, source evidence, meaningful automated tests, a reproducible start path, and honest evidence for all eight competition lifecycle stages. A live URL is desirable; a verified local release is the fallback if hosting is unavailable.

## Initial success measures (targets, not results)

- A reviewer can trace every accepted transition to actual source text; invalid quotations are rejected or held for review.
- The full five-conversation scenario and duplicate/out-of-order variants pass end-to-end tests.
- No accepted deadline revision or closure occurs without the required evidence and review action.
- A judge can start the demo without supplying an OpenAI key and understand its history within three minutes.
- Measure extraction precision/recall, reconciliation false merges, evidence validity, and time to review on a frozen held-out set. Report sample sizes and actual outcomes, including failures.

Do not report these as achieved until verified. Do not use unreviewed candidates in accountability metrics.

## Product-owner checkpoint

Before large-scale implementation, confirm the access model (public synthetic demo plus private single-user workspace is the current default), acceptable handling of confidential conversation data, available deployment/API credentials, and any genuine user observations. These inputs refine the PRD; they are not prerequisites for writing it.
