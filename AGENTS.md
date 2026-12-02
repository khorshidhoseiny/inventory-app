# AGENTS.md — Inventory Management System

These are persistent instructions for Codex working in this repository.

## Sources of truth and order of precedence
1. The user's latest explicit instruction in the current task.
2. `docs/PRD.md` for confirmed product behavior and acceptance criteria.
3. `TASKS.md` for task scope, dependencies, and progress.
4. `codex.md` for the execution workflow and reusable task prompts.
5. The actual repository and running tests for implementation facts.

Read all three documents before proposing work. If a PRD item is marked `[ASSUMPTION]`, treat it as a proposed default, not a user-approved business requirement. Never silently overwrite a confirmed decision. Report contradictions or high-impact unknowns and request a decision when needed.

## Agent skills

### Issue tracker

Work is tracked in the root `TASKS.md` using task IDs, dependencies, acceptance criteria, and verification evidence. See `docs/agents/issue-tracker.md`.

### Domain docs

This repository uses a single-context domain layout with an optional root `GLOSSARY.md` and ADRs under `docs/adr/`. See `docs/agents/domain.md`.

## System description
Single-warehouse inventory app using TypeScript, React, Vite, React Router, TanStack Table, React Hook Form, TanStack Query, Tailwind, shadcn/ui and react-i18next in the client, with Node.js, Express, Zod, Mongoose and MongoDB in the server.

Key business rules:
- Account roles: `ADMIN` and `STAFF`; statuses: `pending`, `active`, `rejected`, `suspended`.
- Public registration can begin from the Email tab or the Telegram QR + bot-generated OTP tab. Both flows require name, one globally unique email, password and confirmation, verified email ownership, and Admin approval before inventory access.
- Only approved, active accounts can access inventory features. Initial Admin is provisioned by a secure backend seed command.
- Access JWT 15 min; refresh JWT 7 days; separate Secure HttpOnly cookies on production HTTPS; rotation, revocation, CSRF protection, and server-side status/role checks.
- Telegram is an optional additional sign-in method on the same User. Verify the trusted Telegram update identity, bind QR challenges to initiating browsers, and never issue a session on scanning alone.
- Verified email is immutable in the first release. Identity and access state changes use append-only sanitized audit events.
- Staff may edit permitted product data, receive, ship, quick increment/decrement, and adjust stock; Staff may not archive/restore or see/change cost price. Reject unauthorized fields at API boundary; omit costs from ALL Staff responses.
- A product has SKU, title, optional description, category, suppliers, cost and sale prices, quantity. SKU is required and unique; prices and stock cannot be negative.
- Maintain a single warehouse. Stock is never edited through generic product PATCH.
- Every committed quantity change has an immutable `StockMovement` containing a User reference, actor snapshot, signed change, final on-hand count, reason, and optional note.
- Stock mutations must be atomic with their movement records; protect against concurrent overselling and duplicate submissions.
- Quick + / - changes exactly one unit without a modal. Receive/Ship dialog amount defaults to 1. Adjustment sets final quantity and note is optional.
- Category deletion is a cascade soft delete of its products, preserving audit history. Product archiving is reversible by Admin and allowed even when quantity > 0.
- Suppliers are many-to-many with products; supplier reference on Receive is optional.
- English (default/LTR) and Persian (RTL) UI. User-entered product/category names are displayed verbatim and are NOT auto-translated.
- Dashboard is operational, not a financial analysis dashboard.

## Work one task at a time
- Start with a read-only inspection of git status and current code before editing.
- Work only on the task ID explicitly chosen by the user in `TASKS.md`. Do not auto-start subsequent tasks.
- Treat every feature task as an end-to-end vertical slice. Complete its persistence, API, authorization, client experience, English and Persian copy, and focused tests in the same task.
- Do not mark a feature task complete while its defined client or server path remains a mock or an unintegrated partial implementation.
- Give a short plan, affected paths, risks, and verification steps before edits. For high-impact architecture or external actions, request confirmation.
- Make the smallest cohesive change that satisfies the task; do not refactor unrelated code.
- Use existing project conventions. Avoid adding new libraries unless required; state why.
- Add focused tests for business logic and security where applicable.
- Do not commit, push, open a PR, deploy, run database migrations on shared environments, or modify cloud credentials without explicit approval.
- Do not expose credentials, JWTs, OTPs or personal data in source code, test fixtures, logs, responses or commits. Use `.env.example`, never real secrets.

## React client conventions
- Keep each feature's API functions in `api.ts` and named TanStack Query hooks under `features/<feature>/hooks/`. Components consume hooks instead of defining `useQuery`/`useMutation` inline. Keep query keys centralized, typed and scoped to the relevant identity; use mutation lifecycle callbacks and explicit invalidation for server-state changes.
- Do not copy query results, props, URL filters or derived values into `useState`. Use TanStack Query for server state, React Router for shareable view state, React Hook Form for forms and pure render-time derivation for calculated values.
- Handle user actions in event handlers. Avoid `useEffect` for data fetching, derived state, mirrored props, and mutation success/error handling. Effects are allowed when essential for an external subscription, timer, DOM integration or URL reconciliation; isolate them in narrowly named hooks, document the reason and clean up correctly.
- Use local state only for genuine ephemeral UI state (for example a dialog selection or a debounce/clock value). Do not misuse the query cache as a general-purpose UI store. Keep hooks feature-local unless genuinely reusable; do not hide avoidable effects behind generic lifecycle hooks.
- Return the native TanStack Query status/result contract (data, isPending, isFetching, isError, error, refetch, mutate/mutateAsync as applicable) from named feature hooks. Do not mirror these flags in useState or derive duplicate loading/error lifecycles. Compose shared mutation authorization/error/invalidation policies in reusable hooks; extract repeated logic with a real shared responsibility, not speculative generic wrappers.
- Separate table configuration, query/mutation hooks and presentational components. Pass AbortSignal for cancelable reads. Test rapid filter changes, reset/back navigation, unmount cleanup, and stale-response or authorization boundaries as applicable.

## Done criteria and handoff
A task is `DONE` only if its acceptance criteria are met and the relevant test/lint/build commands were actually run successfully (or a blocker is explicitly documented). Before marking done:
1. Summarize changed files and behavior.
2. Report exact verification commands and observed outcomes; do not invent results.
3. Note decisions, assumptions, security risks and follow-ups.
4. Update only the selected task's checkbox and evidence/status note in `TASKS.md` if that edit was authorized as part of the task.
5. STOP and ask for the next task ID.

If a dependency is incomplete, stop and report it; do not silently skip dependencies.
