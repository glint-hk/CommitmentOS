# Problem discovery — hypotheses, 15 December 2026

Source: the product owner's master brief. No interviews, field observations, or market study have been conducted in this session. The statements below are hypotheses for validation, not research findings.

## User, job, and journey

**Beachhead persona:** a consultant or project manager in a small project team coordinating deliverables over meetings, email, and chat. The recipient may be a client or teammate. Secondary personas such as founders and freelancers remain possible but unvalidated.

**Job to be done:** after a conversation changes an agreement, reconstruct the current promise and its provenance without rereading every thread or manually reconciling a task tracker.

**Hypothesized journey:** import a conversation → inspect proposed commitments and source text → approve or correct a candidate → import a later conversation → resolve a proposed match/revision → inspect the timeline → review pending or overdue items → draft a follow-up for human approval. Friction and value at each step require user observation.

**Current alternatives to test with users:** memory and message search; manual spreadsheet/task tracker entry; meeting summary tools; shared project boards. We have not established adoption, pricing, or comparative performance for any alternative.

## Smallest differentiated MVP

The five synthetic consulting conversations are the defining vertical slice. The system must preserve the Friday deadline, show a Monday proposal as pending, accept it only when the recipient agrees, mark a delivery message as reported completion, and close only after the recipient's review. Every step must show exact source evidence. The added competitor comparison is a request until separately accepted. Human review handles ambiguous identity or matching; duplicate/out-of-order imports do not create false history.

The dashboard, digest, and broad input support are useful only after this path works. Avoid claiming general conversation understanding based on a fixture-backed demo.

## Key uncertainties and interview guide

Ask at least three people in the beachhead role, if available, to show a recent *consented or anonymised* example. Do not collect client-confidential text in the public repo.

1. When was a promise last disputed or lost across channels? What did recovery cost in time or trust?
2. Which statements count as a commitment in their team? Who may accept a changed deadline or closure?
3. What evidence would make an extracted item trustworthy? When would they reject a suggested match?
4. Would they import conversations manually? Which format and volume would they start with?
5. What data would they refuse to send to an AI provider or hosted service?
6. Would a pending-review inbox save time, or create another queue? What would make it worth opening weekly?

Record participant role, consent, date, direct observations, counterexamples, and changes to requirements. Do not turn leading responses into a measured success rate.

## Risks and edge cases

| Risk | Impact | Initial response |
|---|---|---|
| False merge of similar deliverables | Corrupts history | Conservative workspace-scoped matching; human review for ambiguity; regression fixture |
| Proposal treated as acceptance | Misstates agreement | Separate proposal and acceptance events; transition tests |
| Reported completion treated as closure | Misstates outcome | Separate states and recipient acceptance requirement |
| Unsupported or invented evidence | Breaks trust | Validate exact quotation against stored source; reject or review failures |
| Relative date resolved against upload time | Wrong deadline | Resolve against conversation date/timezone; deterministic date tests |
| Demo fixture mistaken for live AI | Misleading judge | Label demo adapter and restrict it to known synthetic inputs |
| Confidential text leaked to repo/logs/provider | Privacy harm | Synthetic public data, server secrets, minimal logs, explicit live-mode warning |
| Five-day scope exceeds capacity | No runnable release | Prioritize vertical slice, tests, evidence, and release; cut P1 |

## Architecture options for Design stage

1. **Full-stack TypeScript monolith with PostgreSQL:** best fit for transactional ledger and workspace boundaries; adds database setup and hosting work. This is the current preferred direction, subject to the Day 1 design decision.
2. **Local-only application with an embedded database:** fastest independent demo and fewer credentials; complicates shared hosted access and diverges from the proposed hosted workspace model.
3. **Split frontend/API services:** enables independent scaling but adds deployment and contract overhead without demonstrated MVP need; reject unless new evidence demands it.

The Design stage must decide storage, authentication, demo isolation, deployment, and deletion semantics before scaffolding. Do not implement a second database merely as a fallback without a specific requirement.
