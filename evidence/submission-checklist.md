# Submission readiness checklist

| Item | Status | Evidence or required next action |
|---|---|---|
| Product problem, hypotheses, scope, architecture | Recorded | [Stages 1–3](README.md) |
| Five-conversation lifecycle and scope distinction | Verified locally | [Session 11](05-test/session-11.md), [release notes](../docs/release-notes.md) |
| Source grounding, workspace isolation, retry cases | Tested locally; live semantics unverified | [Session 11](05-test/session-11.md), [review remediation](06-review/remediation-02.md) |
| Build, local release, readiness and recovery guide | Verified locally; restore untested | [Session 14](07-deploy/session-14.md) |
| Authenticated in-app digest | Verified locally; scheduler not installed | [Session 15](08-automate/session-15.md) |
| Independent security/code review | Assistant-led skeptical review recorded; external reviewer pending | Verify [review remediation](06-review/remediation-02.md) with a reviewer who did not author the implementation |
| Live extraction held-out precision/recall | Pending | Configure an approved API model, run the frozen set, report all failures |
| Low/high model and effort comparison | Pending | Record actual model IDs and effort settings; run paired clean checkouts per [protocol](05-test/session-12.md) |
| Real-user observations and product-owner access/retention decision | Pending | Collect actual input before confidential use |
| Public deployment, rate limit, cleanup, scheduler and monitoring | Bounded creation and cleanup verified locally; hosting, scheduler and monitoring pending | Schedule `npm run demo:cleanup`, add per-client protection, host, then rerun release checks |
| Private-data retention and restricted DB role | Pending | Decide deletion policy and use a non-owner application role before confidential onboarding |
| Actual screenshots | Browser screenshots of Review and Digest were inspected during Session 16; no standalone image files were saved | Capture exportable screenshots before submission |
| Official competition instructions and final submission | Pending | Obtain official rubric, verify required format, then submit with reviewed artifacts |

No pending row is a claim of completion. Do not submit this checklist as proof of a hosted or production-ready system.
