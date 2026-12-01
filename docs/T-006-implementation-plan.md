# T-006 — Admin Users implementation plan

Status: Approved patch sequence; product/design decisions below reflect the completed interview. T-006A source changes are provided for review; verification limitations are recorded in TASKS.md. Baseline: supplied inventory.zip (T-001–T-005 marked complete in TASKS.md; no Git history included). Keep T-006 open until all patches and final acceptance checks pass.

## Confirmed interview decisions (1–19)

1. Shared Admin/Staff shell: responsive collapsible sidebar, header and reusable page layout. Extend T-006 to include this shell; no separate Admin app.
2. All Users (default), Review Queue with verified-pending count, Invitations. Unverified pending accounts visible in All Users, read-only.
3. Per-row DropdownMenu, read-only details Sheet with permitted actions, direct Approve/Reject buttons in Review Queue, confirmation AlertDialog and password Dialog; Sonner notifications; query invalidation. State/role-specific actions, no bulk mutations. Email immutable.
4. TanStack Table v8 and TanStack Query; server-side name/email search (300 ms debounce), role/status/email verification filters, name/creation-date sort (newest first), pagination 10/20/50 (default 10), URL state and reset to page one on filter changes. Page/table/row/Sheet-specific Skeletons, stable previous data during transitions, localized empty/error/retry states, per-operation pending state, no full-page reload/spinner.
5. Four server-derived clickable StatCards: Total Users, Active Users, Pending Review (verified pending only), Suspended Users. StatCardSkeleton; 4 desktop/2 tablet/adaptive mobile; refresh counts after mutations. Card counts represent entire population, not current filtered page (proposed implementation detail).
6. Optional rejection reason, Admin-only AuditEvent metadata, not in recipient email. Suggested 500-character cap; validate/sanitize.
7. Revoke unused invitations immediately; retain records and audit. Separate invitation lifecycle (pending/accepted/expired/revoked/replaced) and email delivery status.
8. No self-role change or self-suspension, even with multiple Admins; protect last active Admin under concurrent mutations.
9. Audit persists server-side; no Activity UI in T-006.
10. Centered Dialog/AlertDialog forms, Sheet for read-only details; RHF + Zod, field errors, duplicate submit protection, preserve form on error, close on success, unsaved-change warning for editable forms, responsive and mirrored direction.
11. Invitation language selectable en/fa, default current Admin UI locale; persist it, use it for delivery and initial acceptance page; allow page language switching.
12. Existing User email cannot be invited; valid invitation reserves normalized email against public registration (including future Telegram signup). Release on expiry/revoke. Generic public signup response; no account/invitation enumeration. Concurrency-safe identity reservation.
13. Nullable lastLoginAt, updated on successful login (not refresh), localized relative text and exact-date tooltip, never-signed-in state; future Telegram login uses same rule. Auto-login on invitation acceptance counts as sign-in.
14. Revoke all sessions immediately on promotion/demotion; require new sign-in, enforce current server role. Suspension also immediately revokes all sessions.
15. Reopen same rejected record as verified pending; retain identity and email verification; no reopening email.
16. Localized email on approval, rejection, promotion, demotion, suspension, reactivation; state remains committed on SMTP failure.
17. Invite acceptance shows read-only name/email, password and confirmation using existing password policy; valid single-use 72-hour invitation creates active verified Staff and securely signs in, navigates to dashboard. No extra review/verification.
18. Durable email delivery, automatic up to 3 retries with increasing delay for T-006 messages, safe manual retry, no repeated account mutation. Retry invitation sends same still-valid link; replacement creates new token, invalidates old one and observes 3 invitations/address/rolling hour. Preserve existing verification flow's 5-retry policy; proposed reconciliation with PRD §4.4. No secrets in logs/audit/UI; design same-link retry without storing plaintext bearer tokens.
19. Desktop sidebar open by default, icon-only collapsed + tooltips, mobile Sheet, mirrored RTL/LTR, persist collapse, semantic primary active state, role-aware nav, user menu bottom, header breadcrumb/sidebar trigger/theme/language, independent content scrolling. Future pages not implemented here.

All UI uses existing CSS semantic tokens in both themes, shadcn/ui, Tailwind v4, TanStack Table, React Query and existing React conventions; no hardcoded palette in features. Existing auth and previously tested routes must remain functional. User table columns: avatar/name/email, role, status, email verification, date added, last login, actions. No changes to T-007 onward beyond preserving future integration points.

## Proposed sequential patches (five)

### T-006A — Shared UI foundation and documented decisions
Dependencies: T-005. Update docs/PRD.md, docs/design-system.md, TASKS.md (substeps only, keep parent unchecked); implement shared shell/header/sidebar, role-aware navigation and shared UI primitives, Skeleton, theme/locale integration, accessible mobile and collapsed menus. Add only needed dependency declarations and lockfile changes. Keep public auth pages and existing overview/stock behavior; no unimplemented navigation links presented as functional.
Acceptance: current auth pages still work; desktop/mobile, both themes/directions, persisted collapse, accessibility; no unauthorized navigation; existing tests preserved or adjusted only for intentional design changes.

### T-006B — Read-only Admin Users vertical slice
Dependencies: A. Admin-only route and API, safe DTOs, filters/sorting/pagination, server summary/counts, lastLoginAt + successful login hook, All Users table and details Sheet, Skeleton/empty/error states, cards. Add verified-pending list UI/count. Do not expose password hashes, session IDs or raw audit metadata. Deny direct Staff and anonymous API access. Unimplemented operations/tabs not presented as functional.
Acceptance: browser-to-MongoDB read path, actual counts, composable filters, stable pagination, URL state, safe payloads, Staff denial, login timestamp unchanged by refresh.

### T-006C — Review workflow and notification infrastructure
Dependencies: B. Approve/reject/reopen verified applications, optional private rejection reason, direct queue actions, durable transactional outbox/jobs, localized templates, safe manual retry and delivery status, audit, state/count refresh. Reuse existing registration/email infrastructure and do not break verification retries.
Acceptance: registration -> verify -> review -> notification -> login; rejected user blocked, reopen same record, unverified requests denied, duplicate/concurrent decisions safe, SMTP failure preserves committed state.

### T-006D — Account lifecycle and role security
Dependencies: C. Current-session password proof (10 min, no refresh extension), rate limit proof, protect CSRF/origin, suspend/reactivate/promote/demote, immediate revocation, fresh authorization, self and last-active-Admin protection under concurrency, audit and localized notifications, guarded menu/confirmation/Sheet actions. Clear sensitive Admin client cache on session or identity change.
Acceptance: stale proof blocked; correct proof permits authorized transitions; Staff/self/last-admin denial; parallel mutations cannot leave zero active Admins; old access/refresh tokens fail after role change or suspension; reactivation requires new sign-in; notification failure does not roll back.

### T-006E — Invitations and final T-006 verification
Dependencies: D. Invitation model, unique/reserved email concurrency rules, 72h one-time hashed token, localized invite form/table/details, replacement/revoke/retry, rolling rate limit, public redemption page, atomic active Staff creation and secure auto-login. Preserve same-link retry without plaintext token at rest; do not extend expiry on retry. Enforce existing signup/identity invariants and test parallel redemption/signup/replacement/revocation. Complete all three tabs and integrate delivery statuses. Full regression/security/browser verification, update parent T-006 evidence only after observed pass.
Acceptance: invite -> email -> accept -> password -> active Staff -> dashboard; invalid/expired/replaced/revoked links fail, replay creates no second account, no existing User duplicate, concurrent requests safe, role fixed Staff, email immutable, no T-007+ scope creep.

## Verification and delivery protocol

Each patch is incremental against the previous accepted state, with change list, prerequisites, apply/check commands, expected manual checks and actual test results (or explicit blockers). Use `git apply --check` then `git apply` from repository root; no commits/pushes without permission. Preserve package-lock changes alongside dependency changes; do not bundle node_modules, .env, credentials or build caches. A failed patch or regression is corrected before advancing. Test gates: `npm ci` when lockfile changes; `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, appropriate `npm run test:e2e`; final `npm run verify` with supported Node 24/npm 11 and MongoDB replica set plus Playwright. No unexecuted tests are reported as passing.

## Baseline risks and proposed technical resolutions

- ZIP has no .git, so exact Git commit/local uncommitted changes cannot be verified from archive. Validate against local git status and patch context before applying.
- The current mail model only supports EMAIL_VERIFICATION and requires userId; extend for invitations and account outcome messages without regressing existing flows. Invitation retry has to reproduce the same link securely even though invitation token is hash-only; choose an appropriate protected design (e.g. domain-separated keyed derivation from nonsecret nonce using a server secret), document and test it before implementation. Never persist raw invite bearer tokens or expose them in logs. Rate limits and stale job cancellation must prevent retry/replacement bypass.
- Existing PRD specifies five retries for email verification. Three retries approved in interview are scoped to new T-006 mail; verification behavior remains unchanged unless explicitly changed later.
- Current shell has a public overview route and protected /stock placeholder. Maintain existing behavior unless explicitly needed for the new authenticated layout; new inventory screens belong to later tasks.
- Current inspection runtime reports Node 22/npm 10 rather than repo-required Node 24/npm 11; MongoDB and Docker executables were not found. See TASKS.md and the T-006A handoff for actual verification outcomes.
