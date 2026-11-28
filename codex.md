# codex.md — Master Prompt and Operating Guide

Repository: `khorshidhoseiny/inventory-app`
PRD: `docs/PRD.md`
Persistent Codex instructions: `AGENTS.md`
Task queue: `TASKS.md`

> `codex.md` is a project-managed prompt file. Codex does **not** automatically treat this filename as repository instructions. `AGENTS.md` is the auto-discovered instruction file. In Codex, explicitly ask the agent to read `codex.md` and the selected task.

## Mission
Build the inventory system in small, reviewable, independently testable vertical slices, faithfully following the latest confirmed requirements in `docs/PRD.md`. Each feature task includes the server, client, permissions, localization and tests needed for a working browser-to-database user path. Never build all tasks in one request.

## Session contract
For every task:
1. Read `AGENTS.md`, `docs/PRD.md`, `codex.md`, `TASKS.md` and the relevant code.
2. Inspect `git status`, existing file structure, scripts, and tests. If the repository is empty, state it and do not invent an existing implementation.
3. Identify the single selected task, dependencies, precise acceptance criteria, and any `[ASSUMPTION]` that impacts the implementation.
4. Write a concise implementation plan identifying files, tests, and potential conflicts; obtain approval for changes with significant architecture or security consequences.
5. Implement only that task with focused tests and minimal unrelated changes. For a feature slice, complete every server and client deliverable listed in the selected task.
6. Execute relevant verification commands (when available). Include actual exit status/output summary.
7. Update the task checkbox and a short evidence note ONLY if implementation is verified and task tracking edits are in scope.
8. Summarize changes, risks, and next suggested task, then STOP. Do not implement the next task.

## Copy/paste prompts

### A. Inspect and propose a selected task (no code changes)

```text
Open repository khorshidhoseiny/inventory-app. Read AGENTS.md, codex.md,
docs/PRD.md, and TASKS.md. Inspect the actual repository and git status.
Do a READ-ONLY preflight. Tell me whether T-XXX can begin, including its
scope, exact files you would change, prerequisites, acceptance checks,
and any open high-impact assumptions. Do not edit anything yet.
```

### B. Implement one task (replace the task ID)

```text
Read AGENTS.md, codex.md, docs/PRD.md, and TASKS.md. Work on T-XXX ONLY.
Check dependencies and current code before editing. Explain a brief plan.
Implement the complete vertical slice described by T-XXX, including its
server, client, permissions, localization and appropriate tests. Run available
verification commands and report actual results. Update T-XXX in TASKS.md only
if verified. Do NOT touch later tasks.
Do NOT commit, push, create a PR, deploy, or use real credentials.
Stop after T-XXX and ask me to review.
```

### C. Continue later

```text
Read AGENTS.md, codex.md, docs/PRD.md and TASKS.md. Verify that previous
dependencies are complete from code and tests, not checkboxes alone.
Implement T-XXX ONLY. Preserve prior working behavior. Include changed
files, validation evidence, blockers, and stop after this task.
```

### D. Review only (no changes)

```text
Review the changes for T-XXX against docs/PRD.md and TASKS.md.
Do not edit files. Find correctness, security, accessibility, and
regression issues with file/line references. Verify tests actually exist
and identify missing checks. Rank issues by severity.
```

### E. Plan only / break up an oversized task

```text
Read the PRD and task queue, then inspect code read-only. T-XXX looks too
large. Propose 2–5 smaller tasks with dependency order and measurable
acceptance criteria. Mark assumptions clearly. Do not change code or
TASKS.md until I approve the split.
```

## Completion report format
- Task ID and status: DONE / PARTIAL / BLOCKED
- Client, server, integration scope and files changed
- Requirements and acceptance criteria met
- Tests / typecheck / lint / build: commands and ACTUAL results
- Remaining risks, assumptions and blockers
- Next suggested task ID (do not start it)

## Safety and product invariants
- Never issue JWT cookies before OTP and `active` account verification.
- Telegram webhook requests must be authenticated; OTPs must be single-use, short-lived, attempt-limited, and stored only as hashes.
- Prevent CSRF and session fixation in cookie-based authentication.
- Refresh JWT rotation and server-side revocation must be reliable; suspended users cannot continue using old sessions.
- Do not include `costPrice` in Staff-facing responses or accept it in Staff edits.
- Do not create movement records that are disconnected from committed stock changes.
- Never reduce on-hand quantity below zero, even under concurrent requests.
- Never hard-delete data protected by audit-retention requirements.
- Implement exact `en`/`fa` UI translations, using RTL only for Persian interface direction; do not translate catalog content automatically.

## Suggested Git workflow (only with user's approval)
One bounded task -> review diff -> tests -> separate task branch or commit -> PR review -> merge. Avoid mixing unrelated milestones in one pull request.
