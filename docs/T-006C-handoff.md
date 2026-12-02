# T-006C — Review workflow and notification infrastructure

Status: source implementation prepared; **not DONE**. T-006B-v2 source is the exact patch baseline verified by reverse application. The preceding local runtime gate has not been reported. This patch assumes B-v2 (or B + react-refactor) has been applied. No T-006D role, suspension, or invitation functionality is implemented.

## Behavior

- Admin review queue exposes direct Approve / Reject buttons for email-verified pending STAFF; All Users provides the same actions through the row menu and Reopen for verified rejected STAFF. Strict confirmation, optional rejection reason (maximum 500 chars, audit-only), localized feedback, and no optimistic status change. A reopened account keeps its identity and verified email and does not send a new notification. Invitations remain disabled.
- POST `/api/v1/users/:id/{approve,reject,reopen}` accepts strict `{ reason?, password? }` and validates current active Admin access, session-bound CSRF, and recent password proof. Decisions require password proof in the current session within ten minutes (conservative extension of the PRD's explicit requirement for role/status changes, consistent with the earlier review-action interview). Stale proof gets `PASSWORD_REAUTH_REQUIRED`; repeat with the current Admin password. Wrong proof is subject to existing login rate limits. Reason is accepted only for rejection. A failed or repeated transition returns conflict, not another decision email.
- The conditional User transition, audit and delivery job are committed in one MongoDB transaction. Approved accounts sign in as STAFF; rejected and reopened accounts cannot sign in. Audit metadata is not returned in the read DTO or email. Do not enter secrets in the optional reason.
- The existing 30-second email worker sends localized outcomes; approval includes the login URL, rejection does not. The review delivery is queued after commit, independent of SMTP success. Three automatic retries **after** the initial attempt (1, 5, 15 minutes); the prior verification schedule of five retries is retained. Worker claims are fenced against stale DB updates. Reopening cancels superseded unsent/failed jobs and clears the current job reference. SMTP already in flight cannot be recalled, and SMTP delivery is at-least-once: a crash after acceptance but before storing `sent` can result in duplicate email. Account decisions/audits are not duplicated by email retry.
- GET `/api/v1/users/:id/review-notification` returns a minimal current outcome-delivery view; POST `/api/v1/users/:id/review-notification/retry` with `{ jobId }` queues the same failed job only if it is still current, without changing the User decision or creating another job. Retry requires Admin and CSRF. Sheet displays delivery states and retry action. Poll only while queued/processing using React Query `refetchInterval`. Delivery is asynchronous via the existing worker, so a successful review means queued, not sent. In development `EMAIL_TRANSPORT=memory` does not send actual email to the inbox.
- Feature query/mutation hooks expose native TanStack Query state, error and callbacks. `useAdminUserMutation` centralizes retry policy, actor-scoped cache invalidation and session access error handling. `useDialogSelection` is shared by the review dialog and UserDetails Sheet; its only local state is genuine transient selection/focus. RHF/Zod for review form; no new effect. Dialog is a reusable Radix wrapper. Sonner is used for localized successful mutation notifications. One dependency (`sonner ^2.0.7`) is added to the client manifest; lockfile must be updated locally, not fabricated.

## Apply and verify

Run in project root with Node 24/npm 11 and the development MongoDB replica set started. Keep a local checkpoint and inspect `git status` first. Do not delete existing users or DB.

```sh
git apply --check ~/Downloads/T-006C.patch
git apply ~/Downloads/T-006C.patch
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

Use separate browser profiles for Admin and applicant. Register and verify one account (verification delivery depends on local test transport), review it, confirm it leaves the queue and the counts update. Inspect its details notification status. Confirm successful sign-in for approved Staff, blocked sign-in for rejection, and same-record reopening. Validate expired proof, wrong password, rapid duplicate submission, cancellation, RTL/LTR and keyboard focus. With memory transport, use isolated integration tests rather than expecting a real email. Production requires configured SMTP as before; no new environment variables.

New integration tests use `inventory_app_review_test` explicitly; they cover anonymous/Staff denial, CSRF, strict fields, verified-only eligibility, stale/wrong/correct password proof, concurrent decisions, failure/retry, localized templates, no reason disclosure, login gating, and reopen. React tests mock HTTP responses and cover the reproof dialog and invalidation. Existing Playwright Users test extended with review approval. Run browser tests with ordinary development servers stopped so isolated E2E instances start. Full runtime checks are required before considering the subtask complete.

## Actual verification in this environment

- npm install --offline --ignore-scripts --no-audit --no-fund --package-lock-only: exit 1, ENOTCACHED for existing Radix Dialog dependency. No lockfile edited; Node 22/npm 10 instead of required 24/11. MongoDB/Docker not available.
- Global TypeScript `transpileModule` syntax validation: 31 changed TS/TSX files, zero reported syntax errors. Standalone strict typecheck of `shared/src/index.ts`: passed. These do not establish full type safety of the app.
- Node assertions of transpiled email templates: passed approval login URL, rejection without link, both locales, and existing verification template.
- No new `useEffect`; new shared dialog selection hook has one necessary `useState`, replacing the duplicated selection in the previous detail hook.
- `git diff --cached --check` and `git apply --check` against the exact local B-v2 source: passed. User's working tree still needs its own apply check.
- Full workspace lint/typecheck/build, MongoDB integration, React/Vitest and Playwright were not executed. No live email/browser check performed.
