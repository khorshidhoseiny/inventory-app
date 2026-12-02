# T-006B — Admin Users read-only vertical slice

Status: **PARTIAL / runtime verification pending**. The user authorized the next patch after successfully signing in; the complete T-006A browser/lint/typecheck gate has not been reported. Do not mark T-006 or either substep complete solely from this patch.

## Scope and acceptance

- `/users` in the shared authenticated shell, visible in navigation only to ADMIN. The client route does not mount its data queries for STAFF; the API authenticates the access session and reads current User status and role on every request. GET responses use `Cache-Control: no-store`.
- `GET /api/v1/users?search=&role=ADMIN|STAFF&status=pending|active|rejected|suspended&verification=verified|unverified&sortBy=name|createdAt&sortDir=asc|desc&page=1&limit=10|20|50`. Defaults: creation date descending, page 1, ten rows. Strict scalar query validation, escaped literal case-insensitive substring search, deterministic secondary `_id` sort, bounded page/limit. Search/filter/sort/pagination are server-owned. Names use English ICU case-insensitive sorting; user content is not translated. This is an MVP substring search, not an indexed full-text system.
- `GET /api/v1/users/summary`: global counts of total Users, active Users, verified pending applicants and suspended Users; not affected by the current table filters. `GET /api/v1/users/:id`: safe read-only details. DTO and database projection allowlist only the fields shown in the feature. No raw credentials, tokens, private Telegram identifiers, approval actors or audit metadata.
- `lastLoginAt` is an optional date in User. Record successful password login in the existing session transaction using `$max` (no update during refresh or failed login). For existing accounts without this field, read their most recent existing USER_LOGIN audit timestamp; no backfill or destructive migration. No audit UI. Future Telegram and invitation sign-in must write the same field.
- Default All Users view, verified-only Review Queue (forced query filters even when URL parameters try to override them), disabled Invitations tab until T-006E. Four clickable server-derived StatCards, TanStack Table v8 controlled state, URL state, search debounce, composed filters, sortable name/date columns, 10/20/50 rows, horizontal scroll on small screens. Keep previous data only within the same tab while parameters change; no fake rows or actions on stale placeholder data. Skeletons for table rows, cards and details; localized retry and empty states.
- Shared local shadcn-style Table, Badge and StatCard; actual Radix Dialog and DropdownMenu primitives in local Sheet/Menu wrappers. These are adapted implementations using existing project tokens, not output of a shadcn CLI run. Sheet opens at logical end, shows immutable fields and provides focus restoration. `--warning` and `--overlay` added to both themes. Existing green primary tokens unchanged. English/Persian namespace. Scoped query keys and immediate cache cleanup on session change/logout. No external service or mail configuration changes.
- T-006C adds approve/reject/reopen and mail infrastructure; T-006D adds role/status changes and session revocation; T-006E adds invitations. Do not enable or simulate these mutations now.

## Apply and verify

Run in the project root after applying T-006A. Stop the running development processes first (Ctrl+C). Keep MongoDB running. Inspect `git status`; retain a checkpoint of your current local work. No commit/push is performed by the patch.

```sh
git apply --check ~/Downloads/T-006B-v2.patch
git apply ~/Downloads/T-006B-v2.patch
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

The manifest pins `@tanstack/react-table` 8.21.3, `@radix-ui/react-dialog` 1.1.15 and `@radix-ui/react-dropdown-menu` 2.1.16. npm must resolve the dependency tree and write `package-lock.json` locally. Do not run `npm ci` before the lockfile is synchronized. Review/retain that lockfile with the patch. If npm cannot reach the registry, report the install error; do not delete the database or replace package versions blindly.

Open `http://localhost:5173/users` after Admin login. Verify real User rows and global counts, all status/role/verification filters, name/email search including literal regex characters, both directions of date/name sorting, page size and URL reload, Review Queue, and read-only details menu/Sheet. Switch en/fa, light/dark and desktop/mobile; use keyboard/Escape to open/close the menu and detail sheet. Old Admin login times should appear using historical audit fallback or new login timestamp. The queue may legitimately be empty; the invitation tab is disabled by design. Unverified accounts cannot be reviewed. Do not create test records in the real database via destructive test commands.

For integration tests, use the isolated `inventory_app_test` MongoDB (default server test URI), with the replica set available. For browser tests, stop ordinary `npm run dev` first so Playwright starts its own isolated `inventory_app_e2e` server rather than reusing development processes:

```sh
CI=1 npm run test:e2e
```

The existing session test now expects the Admin Users link. New server integration tests cover anonymous/Staff denial, current-role/status enforcement, safe DTOs, summary/queue/filter/pagination/search, invalid input, legacy timestamp fallback and login/refresh behavior. New client tests cover URL state and Admin route/queue; a browser test covers actual Admin reads, sheet and Staff denial. The tests have been authored but could not be executed here.

## Actual verification in the patch environment

- `npm install --offline --ignore-scripts --no-audit --no-fund --package-lock-only`: exit 1, ENOTCACHED for Radix Dialog; DNS resolution to registry.npmjs.org also failed. No lockfile fabricated.
- Global TypeScript standalone transpile/syntax validation of 38 changed TS/TSX files: zero syntax/transpilation errors. This is not a full workspace typecheck.
- Isolated TypeScript strict typecheck of the shared DTO and pure URL-state module: exit 0.
- Node assertions executing transpiled pure URL-state code: passed defaults, verified queue enforcement, composed filter round trip and invalid URL input fallback. Node assertions executing the extracted literal search/filter functions: passed. These are not MongoDB, React, Vitest or Playwright integration results.
- `git diff --cached --check`: passed. Patch applicability checked on a clean reconstructed relevant-file baseline, not the user's actual local working tree. The original T-006A patch artifact was not available in the current runtime; overlapping route/navigation/task/test context was reconstructed from the previous creation commands. Local `git apply --check` is mandatory.
- Full lint/typecheck/build/unit/integration/browser tests were NOT run: dependency installation blocked; runtime has Node 22/npm 10 instead of required 24/11, no Docker/MongoDB. No visual browser review completed.

Keep T-006 unchecked. Apply locally, send actual verification output and screenshots, fix any errors, and only then proceed to T-006C.

## React architecture revision (v2)

The follow-up refactor is limited to the actual T-006B files and its auth-provider integration. No new dependencies, no changes to server/business rules. Users page, table, filters and details consume named feature hooks. URL is the sole filter source, including raw input; normalized search is delayed 300 ms before enabling reads. Pagination correction uses a narrowly scoped effect only for authoritative results. User detail selection and relative-time clock are legitimate local UI state. Query errors invalidate the session at the request boundary; cancellation guards prevent obsolete requests from doing so. The auth provider composes session query, mutation and browser lifecycle hooks; BroadcastChannel setup/cleanup now occurs in an effect and refresh completions are guarded against obsolete identity updates. Existing pre-T-006B pages/shell are not comprehensively rewritten because the exact T-006A artifact is unavailable. `AGENTS.md` records the frontend rules for subsequent work.

Added tests for rapid search/filter/reset, preserving raw URL text, debounce cleanup, page correction and StrictMode channel lifecycle. These are authored tests, not a claim that Vitest passed. Dependency resolution remains blocked in the patch environment. Local full typecheck, lint, build, unit and browser checks remain mandatory.

If the original T-006B.patch has already been applied, apply T-006B-react-refactor.patch instead of the full v2 patch. Do not apply both.
