# Synthetic demo guide

## Run locally

Use Node 24 and a PostgreSQL database. Set `DATABASE_URL` in `.env.local` and in the shell used for migrations and tests. Run `npm ci`, `npm run db:migrate`, and `npm run dev`, then open the local URL shown by Next.js. No OpenAI key is needed for the fixed synthetic scenario. Do not use private client data in this demo.

## Walkthrough

1. Choose **Try the live demo**. A random HttpOnly cookie creates a separate server-side workspace for this browser.
2. Import **Pricing commitment**. In Review, check the highlighted source and approve the new commitment. Its original and current due date should be 11 December 2026.
3. Import **Deadline request**. Link the candidate to the existing commitment and approve. The proposed date should be 14 December; the current date should still be 11 December.
4. Import **Client reply and scope request**. Link and approve the deadline acceptance. Dismiss the separate competitor-comparison request because it is not itself a promise. The current date should now be 14 December.
5. Import **Analysis delivered**. Link and approve the reported completion. Status should be `reported_complete`, not closed.
6. Import **Client acceptance**. Link and approve the acceptance. Status should be closed. Open Commitments to inspect all five event quotations and the original/current dates.

After the first approval in step 2, you can open **Digest**, choose 10 December 2026, and see the 11 December deadline as due soon. Re-running that same date reuses its snapshot. A new date run after closure will not list the closed commitment as overdue.

The Overview counts only reviewed commitments. Conversations retains the five source texts. **Start fresh** starts another isolated workspace. Each session expires after one day; old synthetic data is not automatically deleted yet.

## Limits

The five exact fixtures use a deterministic adapter. They demonstrate review and lifecycle mechanics, not general AI extraction accuracy. Real conversation input is available only through the private API, which uses a single-operator token and is not ready for confidential production use. The live OpenAI path has not been exercised with an API key. Hosting, retention cleanup, rate limiting, and independent security review remain pending.
