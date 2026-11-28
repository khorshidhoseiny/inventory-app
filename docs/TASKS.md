# TASKS.md — Inventory Management Implementation Backlog

Version: 1.0 | PRD reference: `docs/PRD.md` v2.0

## How to use this backlog
- `[ ]` = not started; `[x]` = verified complete; `[-]` = blocked/partial (describe why).
- Explicitly select ONE task ID when prompting Codex. Never ask it to implement an entire phase in one run.
- Complete tasks in dependency order; a PRD `[ASSUMPTION]` is not a confirmed business decision.
- Before coding each task, inspect existing repository state, state intended files, and note risks/unknowns.
- When verified, add a short `Evidence:` note under that task with the actual test/build command and outcome. No tests are presumed passing upfront.
- Before undertaking a security-sensitive task, examine threats, abusive flows and account status transitions.
- Suggested default: TypeScript + Vite + Express + MongoDB/Mongoose + Zod, but these remain technical assumptions requiring sign-off.
- For task status updates, modify only the selected task and any explicitly agreed dependency clarification.

## Phase 0 — Repository and tooling foundation

- [ ] **T-001 — Repository discovery and architecture decision record.** Depends: none. Deliver a short checked-in `docs/architecture.md` documenting actual repo contents, packages/versions to use, local dev plan, open PRD assumptions and chosen mono-repo structure. **Acceptance:** existing contents are inventoried; confirmed requirements are not overwritten; plan distinguishes assumptions from decisions. **Verification:** inspect repository and `git diff --check`; no app code changes.
- [ ] **T-002 — Workspace and package scripts.** Depends: T-001. Establish workspace `client/`, `server/`, shared scripts, `.gitignore`, `.env.example` (no real secrets), readme bootstrapping. **Acceptance:** clean installs; documented dev/test/build scripts resolve to real commands. **Verification:** package-manager install + script checks.
- [ ] **T-003 — Client shell.** Depends: T-002. Set up React, routing, Tailwind/shadcn foundation and placeholder routes, without domain functionality. **Acceptance:** app renders a shell; route navigation works. **Verification:** client build/typecheck and smoke test.
- [ ] **T-004 — Express service shell.** Depends: T-002. Add typed server, health endpoint, config validation, error middleware, clean startup/shutdown. **Acceptance:** health responds, invalid config gives a safe error. **Verification:** API smoke tests and typecheck.
- [ ] **T-005 — MongoDB connection and test setup.** Depends: T-004. Configure DB connection, safe local replica-set instructions (for transactions), migration/index setup approach and isolated test DB. **Acceptance:** connection/error handling verified with no secrets committed. **Verification:** integration connection and failure tests.
- [ ] **T-006 — Quality baseline.** Depends: T-003, T-004. Add lint, formatting, unit/integration test runner and CI checks. **Acceptance:** commands run and a deliberately failing test fails CI in a proof check (reverted afterward). **Verification:** lint, typecheck, tests, builds, CI config inspection.

## Phase 1 — Accounts and email/password authentication

- [ ] **T-007 — User and account-state model.** Depends: T-005. Define `ADMIN`/`STAFF`, `pending`/`active`/`rejected`/`suspended`, partial unique email/Telegram indexes and optional credentials. **Acceptance:** Telegram-only users without email/password are supported; duplicates rejected. **Verification:** model validation/index tests.
- [ ] **T-008 — Secure initial Admin provisioning.** Depends: T-007. Add idempotent backend-only Admin bootstrap. **Acceptance:** cannot create public Admin; repeat execution does not elevate a second account. **Verification:** seed tests.
- [ ] **T-009 — Email/password registration and login.** Depends: T-007. Implement pending registration and safe password hashing/checks; active-only login. **Acceptance:** non-active users cannot access protected data; password not leaked. **Verification:** auth API tests including failures.
- [ ] **T-010 — JWT cookies, refresh sessions, rotation and logout.** Depends: T-009. Implement separate cookie-carried 15m access JWT / 7d refresh JWT, HttpOnly + Secure HTTPS production policy, CSRF/origin controls, refresh rotation/replay detection, revocation. **Acceptance:** replay/expired/refused tokens fail; logout revokes access; no token in JS-readable response. **Verification:** cookie, CSRF, session and rotation tests.
- [ ] **T-011 — Admin approval and suspension APIs.** Depends: T-008, T-010. Admin lists/approves/rejects pending applications, suspends and reactivates accounts. **Acceptance:** only Admin can change statuses; suspension immediately revokes sessions. **Verification:** RBAC/status-transition integration tests.
- [ ] **T-012 — Email reset and verified email ownership.** Depends: T-010. Implement expiring single-use reset links and verified ownership checks per PRD assumptions requiring sign-off. **Acceptance:** no user enumeration, reset invalidates prior sessions, no plaintext reset tokens stored. **Verification:** reset/replay/expired/rate-limit tests.

## Phase 2 — Telegram QR / OTP and identity linking

- [ ] **T-013 — Telegram identity and browser-bound challenge models.** Depends: T-007, T-010. Add `TelegramVerification`, hashed QR deep-link challenge, purpose/expiry/attempt count and binding to browser. **Acceptance:** secure, one-use challenge, no QR token leaks user secrets. **Verification:** model + challenge tests.
- [ ] **T-014 — Bot webhook and OTP generation/sending.** Depends: T-013. Trusted Telegram bot handler validates Telegram update authenticity, generates OTP inside bot service, stores hash, sends code. **Acceptance:** forged webhook rejected, OTP never logged/stored in plaintext, resend invalidates prior code, throttling. **Verification:** mocked Telegram update and delivery tests.
- [ ] **T-015 — Telegram signup and login verification endpoints.** Depends: T-014. Build QR/deep link initiate and verify, pending Telegram-only signup, active-only login, cookie issuance after successful OTP. **Acceptance:** scan alone never logs in; incorrect/expired/replayed/foreign browser OTP rejected; no email required. **Verification:** complete mocked happy-path and adversarial auth tests.
- [ ] **T-016 — Link Telegram and email methods; Telegram password recovery.** Depends: T-012, T-015. Securely link an unclaimed Telegram ID to an email account and add verified email method to Telegram-only account; optional OTP password reset. **Acceptance:** one identity per user, no silent merge, secure re-authentication and fallback login. **Verification:** account takeover and linking tests.
- [ ] **T-017 — Frontend signup, login and approval-state screens.** Depends: T-003, T-010, T-015. Build two independent auth tabs/flows, QR fallback link, OTP form, pending/rejected/suspended messaging. **Acceptance:** both methods usable with correct protected navigation and error states. **Verification:** UI tests and API-backed smoke tests.

## Phase 3 — Catalog, supplier and archive APIs

- [ ] **T-018 — Category schema and Admin CRUD API.** Depends: T-005, T-010. Validate category title, optional description; create/edit/list. **Acceptance:** role restrictions and input validation enforced. **Verification:** API tests.
- [ ] **T-019 — Supplier schema and CRUD API.** Depends: T-005, T-010. Support `name`, contact details, active/soft-deleted state, search. **Acceptance:** Admin writes, Staff can read/select; deleted supplier not eligible for new associations. **Verification:** API tests.
- [ ] **T-020 — Product model, create/edit API and field authorization.** Depends: T-018, T-019, T-010. SKU unique, prices nonnegative, supplier IDs many-to-many, `quantity` excluded from generic PATCH. **Acceptance:** Staff can edit permitted fields but cannot read/write cost; Admin can create; initial quantity handling delegates to inventory core once implemented. **Verification:** field-level privacy and validation tests.
- [ ] **T-021 — Product search, status filters, sorting and pagination.** Depends: T-020. Server-side title/SKU/description search, category, stock status 0/1–5/6+, sortable title/quantity/sale price, page sizes 10/20/50. **Acceptance:** filters and sorting compose predictably; response redaction works for Staff. **Verification:** combined query tests.
- [ ] **T-022 — Archive and restore products.** Depends: T-020. Admin-only reversible archive with positive quantity allowed. **Acceptance:** archived products disappear from active lists; stock mutations blocked; restore preserves quantity and history. **Verification:** role and lifecycle tests.
- [ ] **T-023 — Category cascade soft delete.** Depends: T-018, T-020. Admin soft-deletes a category and all linked products (active and archived) without destroying audits. **Acceptance:** no operational visibility or mutations on deleted products; no UI restore path. **Verification:** cascade + historical retention integration tests.

## Phase 4 — Atomic stock operations and immutable history

- [ ] **T-024 — StockMovement model and atomic inventory domain service.** Depends: T-005, T-007, T-020. User ref + snapshot; product snapshot; `change`, `previousQuantity`, `onHand`, `reason`, `source`, optional note/supplier; transaction-bound writes. **Acceptance:** no stock change without movement; no movement without stock change; immutable history. **Verification:** transaction rollback/invariants tests.
- [ ] **T-025 — Initial stock movement on product creation.** Depends: T-020, T-024. Create positive initial stock audit record in the same transaction as product creation. **Acceptance:** opening quantity tracked; actor attached; failed create yields no orphan movement. **Verification:** integration tests.
- [ ] **T-026 — Receive stock endpoint.** Depends: T-024, T-019. Amount positive integer (default 1 in UI), note optional, supplier optional; add stock and movement atomically. **Acceptance:** supplier and actor recorded; invalid supplier/amount rejected. **Verification:** success and rejection tests.
- [ ] **T-027 — Ship stock and quick +/- endpoints.** Depends: T-024. Ship amount positive, reject insufficient stock; quick actions adjust exactly 1 and source=`QUICK_ACTION`. **Acceptance:** quantity never negative; race-condition attempts cannot oversell. **Verification:** API + concurrency tests.
- [ ] **T-028 — Adjustment endpoint.** Depends: T-024. Admin and Staff set nonnegative final quantity; optional note, signed delta derived server-side. **Acceptance:** no direct quantity PATCH; audit is accurate for +/- changes. **Verification:** validation and RBAC tests.
- [ ] **T-029 — Movement read APIs and audit access.** Depends: T-024. List/search/filter movements by product, reason and date; expose signed change, on-hand, user ref + snapshot, note, supplier and time. **Acceptance:** no edit/delete endpoints, history survives archiving/category soft delete. **Verification:** read filter and immutability tests.
- [ ] **T-030 — Race, retries and session safety regression suite.** Depends: T-026 to T-029, T-010. Stress concurrent requests, write conflicts, duplicate retries/idempotency and revoked sessions. **Acceptance:** no duplicate/dropped stock movements or negative inventory. **Verification:** deterministic integration tests on transaction-capable MongoDB.

## Phase 5 — Product UI and responsive bilingual experience

- [ ] **T-031 — Main shell, English/Persian i18n, RTL/LTR and themes.** Depends: T-003. Navigation, language/theme toggle, route-aware heading, English default; user-entered catalog strings unchanged. **Acceptance:** full shell switches `dir`, layout and label translations correctly. **Verification:** i18n/RTL tests and visual smoke checks.
- [ ] **T-032 — Categories cards UI.** Depends: T-018, T-023, T-031. Card display, edit dialog and cascade-delete confirmation warning. **Acceptance:** UI communicates that linked products will disappear; role buttons hidden and API protected. **Verification:** UI tests.
- [ ] **T-033 — Supplier management UI.** Depends: T-019, T-031. Supplier list, search, Admin add/edit/soft delete. **Acceptance:** selectable suppliers on active products; invalid input feedback. **Verification:** UI tests.
- [ ] **T-034 — Products TanStack Table.** Depends: T-021, T-031. Search title/SKU/description; filter category/stock; sort title/qty/sale price; 10/20/50 page options. **Acceptance:** server-driven table, loading/empty/error states, mobile horizontal scroll, Staff cost hidden. **Verification:** UI tests.
- [ ] **T-035 — Product create/edit centered dialogs.** Depends: T-020, T-034. React Hook Form validation; Admin create and allowed Admin/Staff edit; supplier multi-select. **Acceptance:** unauthorized fields absent; errors and mutation cache updates correct. **Verification:** form tests.
- [ ] **T-036 — Stock actions, quick controls and toast feedback.** Depends: T-026 to T-028, T-034. Receive/Ship amount=1 default and optional note; Adjustment final quantity and optional note; table immediate +/- and Toast. **Acceptance:** no optimistic phantom stock after errors; no action on archived/deleted items. **Verification:** component + integration tests.
- [ ] **T-037 — Movement table and stock history modal.** Depends: T-029, T-031. Signed `Change`, `On Hand`, `By` user identity, `Note`, `Reason`, date; history dialog per product. **Acceptance:** search/filter/pagination and immutable read-only history shown. **Verification:** UI tests.
- [ ] **T-038 — Archived page.** Depends: T-022, T-031. Archived listing with Admin Restore only, no stock actions. **Acceptance:** positive-stock archived products preserved; Staff cannot restore. **Verification:** UI tests.
- [ ] **T-039 — Dashboard and low-stock alerts.** Depends: T-021, T-029, T-031. Total products/categories, Low/Out of Stock and recent movements; no financial profit widgets. **Acceptance:** counts exclude archived/deleted inventory and match backend. **Verification:** API + UI tests.
- [ ] **T-040 — Admin Users and Profile/Security UI.** Depends: T-011, T-016, T-031. Approval/rejection/suspension flows, Admin Staff management, optional Telegram linking and password recovery. **Acceptance:** distinct status transitions, role controls and user feedback; no private token display. **Verification:** UI tests.

## Phase 6 — Release hardening

- [ ] **T-041 — Full bilingual, responsive and accessibility audit.** Depends: T-032 to T-040. Check Persian RTL forms/navigation/toasts/tables, English LTR, keyboard access, contrast, screen sizes, locale formatting. **Acceptance:** documented tested viewports and remedied blocking issues. **Verification:** automated accessibility checks + manual review notes.
- [ ] **T-042 — Security and privacy audit.** Depends: T-030, T-040. Review CSRF, cookies, session rotation, Telegram webhook, OTP replay/abuse, RBAC, cost filtering, injection protection, secret handling. **Acceptance:** no known critical/high vulnerabilities left unaddressed. **Verification:** threat checklist, security integration tests.
- [ ] **T-043 — End-to-end MVP acceptance suite.** Depends: T-041, T-042. Run registration/approval -> login -> product/category/supplier -> stock -> archive -> audit workflows for Admin and Staff. **Acceptance:** PRD acceptance criteria evidenced by real executed tests. **Verification:** E2E output + concise traceability report.
- [ ] **T-044 — Deployment documentation and release handoff.** Depends: T-043. Document environments, Mongo transactions prerequisites, HTTPS/cookie settings, webhook configuration, seed, backup and recovery; no live deployment without permission. **Acceptance:** reproducible setup guide and explicit unresolved assumptions. **Verification:** clean-environment dry-run/checklist where possible.

## Dependency and progress notes

**Suggested starting sequence:** `T-001` -> `T-002` -> `T-003` and `T-004` -> `T-005` -> `T-006` -> `T-007` ...

**Open decisions inherited from PRD v2:** technical stack add-ons (TypeScript/Mongoose/Vite/Zod), exact Telegram bot hosting/integration, verified-email signup requirements, Staff create-product permission, supplier write permissions, duplicate-request/idempotency strategy, authentication cookie deployment topology and other `[ASSUMPTION]` items. Do not silently promote assumptions into product requirements.

**Status log:** All tasks are NOT STARTED at initial creation. No code has been implemented or tests run as part of preparing this planning package.
