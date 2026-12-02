# T-006D — Account lifecycle, role security and session revocation

Status: source patch prepared, runtime verification pending. Depends on T-006B-v2 (or B + its refactor), then T-006C. The parent T-006 remains unchecked. T-006E invitations and T-007 password recovery/reset are out of scope. No new dependency, environment variable, database migration script or lockfile change.

## API and behavior

- `PATCH /api/v1/users/:id/role` strict `{role: "ADMIN" | "STAFF", password?: string}` promotes active, email-verified Staff, or demotes another active/suspended Admin. Suspension status is retained when demoting a suspended Admin. Repeating a transition that no longer applies returns 409. Email is immutable.
- `POST /api/v1/users/:id/suspend`, `/reactivate`, `/revoke-sessions` strict `{password?: string}`. Active -> suspended, suspended -> active, or explicit sign-out of all existing sessions on another active/suspended account without changing role/status. All actions require an active Admin, session-bound CSRF and password proof no older than 10 minutes (server prompts for current password otherwise; existing rate limits apply). Self-management denied, including manual session revocation; self logout remains available. Response contains role, status and revokedSessions count. All actions use the same confirmation dialog and localized results; no optimistic role/status update.
- Role changes and suspension revoke every unrevoked refresh family and clear its CSRF hashes in the same transaction as the target change and audit. Reactivation never restores tokens. Manual revocation allows a later new login and sends no email. Current access JWTs are rejected by server-side session checks on subsequent protected requests, regardless of their remaining lifetime. No push notification/browser remote-close mechanism is added; a stale screen may remain until refetch or the next API request. Already in-flight authorized work is not cancelled retroactively.
- `fenceAdminActor` writes an internal revision on the current active Admin and their unrevoked session in each management transaction. All management operations acquire actor first and then write target; competing demotion/suspension of the actor, session revocation, or opposite-direction actions conflict and transaction retries recheck eligibility. Explicit last-active-Admin check is also present. Login writes the same target revision, verifies role/status/password hash still match when creating a session, and records last login atomically. A login that serializes after a manual revoke is permitted; a login cannot bypass suspension or role revocation via a stale read. The new optional-on-existing-record counter is initialized by `$inc`; no data rewrite required. It is not exposed by the read DTO.
- Account transitions and audit and notification job are atomic. Reuses the C worker and existing `review-notification` read/retry endpoint and `reviewDeliveryJobId` field (now latest account notification, to avoid a migration). Four new localized email types. As a deliberate latest-state policy, a newer transition cancels an older unsent/failed/processing outcome job, retaining sent history. This prevents obsolete outcomes being retried; not every rapid intermediate transition will necessarily be mailed. SMTP already in flight cannot be recalled and delivery remains at-least-once after a worker crash. Each transition retains its audit. Manual retry only requeues the still-current failed job; does not repeat the transition. Existing C review email and reopening semantics are preserved. No actual inbox delivery with memory transport.

## Frontend architecture

- `features/users/hooks/useUserActionMutation.ts` composes existing `useAdminUserMutation`; exposes native mutation result, error, pending state and callbacks, centralizes cache invalidation. `useUserActionForm.ts` handles RHF/Zod, reproof and localized error key. `useUserActionDialog.ts` composes `useDialogSelection`. `UserActionDialog` replaces review-only dialog and handles all eight actions with the shared ConfirmationDialog. Components do not implement query/mutation lifecycle state.
- Pure `userActions.ts` derives menu eligibility; server remains authoritative. `lib/hooks/useDropdownDialogTrigger.ts` extracts repeated menu/modal focus coordination. Existing details notification query/retry hooks serve new notification types with TanStack polling. No new `useState` or `useEffect`; existing local selection and refs remain legitimate UI state. No new UI library. English/Persian translations extended.

## Apply / validate on local Mac

Stop the application but leave MongoDB replica set running. Check local Git status and preserve work; patch is not a commit to your repository. Apply only after C is present:

```sh
git apply --check ~/Downloads/T-006D.patch
git apply ~/Downloads/T-006D.patch
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

Use two separate browser profiles and a test Staff account. Promote it, ensure its old sessions fail and fresh login has Admin role; demote and repeat; suspend with two active devices; verify no access or sign-in until reactivated and old tokens remain invalid. Test manual revoke preserving role/status. Test self-menu restrictions and a stale/wrong password proof. Review old Review Queue flows, notification retry, keyboard and RTL. Do not operate on real production users for testing. New server tests use isolated `inventory_app_lifecycle_test`; new client tests exercise menu eligibility and the role PATCH confirmation/invalidation. Run full E2E suite as part of the gate before marking T-006 done.

## Observed verification and limitations

- Rebuilt the relevant B-v2 and C code from the provided ZIP and patch files. Patch A not available, so its unrelated navigation/routes/E2E files were not reconstructed; the D task line/context was reconstructed from C. The D patch touches none of those A-only files. Exact C-derived changed code is the local baseline; local apply check on user's actual tree still required.
- `npm install --offline --ignore-scripts --no-audit --no-fund --package-lock-only`: ENOTCACHED for existing Radix Dialog; Node 22/npm 10 here rather than required Node 24/npm 11. MongoDB/Docker not installed. No full lint/typecheck/build, Vitest, server integration or Playwright results claimed.
- TypeScript transpileModule syntactic validation: 30 existing/new changed TS/TSX files, zero errors. Strict standalone typecheck of shared contract and pure UI action eligibility passed. Standalone Node assertions for seven menu eligibility cases and twelve bilingual notification cases passed. `git diff --cached --check` and patch apply check against local C-derived baseline passed. These checks do not replace full typecheck or concurrency tests against a replica set.
