# Inventory App Architecture Record

**Status** Approved foundation for T-001

**Recorded** 2026-11-28

**Scope** Repository structure, technology baseline, runtime boundaries, and local development plan

This record translates the confirmed product requirements in `docs/PRD.md` into an implementation foundation. It does not define application code or replace the PRD.

## Decision labels

- **Decision** records a confirmed business or architecture choice.
- **Proposal** records a technical baseline to validate when the related implementation task begins.
- **Open assumption** records a choice that still needs an explicit decision before the affected feature is implemented.

## Existing repository inventory

At T-001, the repository contains planning documentation only.

| Path | Purpose |
|---|---|
| `AGENTS.md` | Persistent repository instructions and product invariants |
| `README.md` | Repository title |
| `TASKS.md` | Ordered implementation backlog and task dependencies |
| `codex.md` | Task execution workflow and reusable prompts |
| `docs/PRD.md` | Confirmed product behavior, acceptance criteria, and open assumptions |

There are no package manifests, lockfiles, application source files, tests, environment templates, or build scripts at this point. Those foundation files belong to later tasks, beginning with T-002.

## Confirmed architecture decisions

### Repository organization

**Decision** Use one monorepo with three primary areas.

- `client/` owns the browser application.
- `server/` owns the HTTP API, authorization, domain rules, and persistence.
- `docs/` owns product and technical decisions.

**Proposal** Use npm workspaces at the repository root. Root scripts will coordinate development, tests, type checking, linting, and production builds after they are introduced in T-002 and T-003.

### Application boundaries

**Decision** The React client communicates with the Express API over JSON routes under `/api/v1`. TanStack Query owns remote server state. React Hook Form owns interactive form state. TanStack Table owns table state while the API remains responsible for product search, filters, sorting, and pagination.

**Decision** The Express server is the authority for authentication, account status, role checks, field-level permissions, validation, and stock invariants. Client route guards and hidden actions provide user feedback, while every protected API operation independently enforces access.

**Decision** MongoDB stores application data. Quantity changes and their immutable `StockMovement` records must commit atomically through a server-side inventory domain service. Local and hosted MongoDB environments therefore need replica-set transaction support.

**Proposal** Production should expose the client and `/api/v1` through the same origin. This supports the approved HttpOnly cookie session design and reduces cross-origin cookie and CSRF complexity. The final deployment topology and cookie policy remain open until the authentication architecture task.

### Authorization baseline

These permissions supersede earlier conflicting discovery statements.

| Capability | Admin | Active Staff |
|---|:---:|:---:|
| View authorized inventory features | Yes | Yes |
| Create products | Yes | No |
| Edit title, description, SKU, category, and sale price | Yes | Yes |
| View or modify cost price | Yes | No |
| Receive, Ship, and Adjust Stock | Yes | Yes |
| Archive or Restore products | Yes | No |

**Decision** Unauthenticated users and accounts with `pending`, `rejected`, or `suspended` status cannot access inventory features. The server must check for an authenticated, active account before applying role and field permissions.

**Decision** Staff product updates use an explicit allowlist. Requests containing `costPrice`, archive fields, restore fields, quantity, or other Admin-only fields are rejected. Staff responses omit cost price across product details, lists, nested objects, aggregates, errors, and future exports.

**Decision** Quantity is changed only through Receive, Ship, Adjustment, and quick stock operations. Generic product updates never accept quantity.

### Language and interface direction

**Decision** The interface supports English as the default LTR language and Persian as RTL. `react-i18next` will manage interface translations. Language changes update the application root `lang` and `dir` attributes. Catalog text remains exactly as entered and is never automatically translated.

## Technology baseline

**Decision** Use TypeScript across the client and server. Use React with Vite for the client, Express for the API, Mongoose for MongoDB access, Zod for boundary validation, React Router for client navigation, and react-i18next for localization.

The following versions are the proposed installation baseline. They were checked against the npm registry on 2026-11-28. T-002 must resolve and lock the actual dependency graph before these become installed versions.

| Technology | Proposed baseline | Compatibility note |
|---|---:|---|
| Node.js | `24.x LTS` | Satisfies the selected toolchain engine requirements |
| npm | `11.x` | Root workspace package manager |
| TypeScript | `~7.0.2` | Shared compiler generation for client and server |
| React and React DOM | `^19.3.1` | Meets the selected React Router peer requirement |
| Vite | `^8.4.0` | Requires Node `^20.19.0` or `>=22.12.0` |
| `@vitejs/plugin-react` | `^6.3.0` | Declares compatibility with Vite 8 |
| React Router | `^8.5.3` | Requires Node `>=22.22.0` and React `>=19.2.7` |
| TanStack Query | `^5.108.4` | Supports React 19 |
| TanStack Table | `^9.3.1` | Supports React 19 and Node 24 |
| React Hook Form | `^7.92.0` | Supports React 19 |
| Tailwind CSS | `^4.3.5` | Client styling foundation |
| shadcn CLI | `4.23.1` | Generates owned component source during client setup |
| react-i18next | `^18.0.3` | Supports React 19 and TypeScript 7 |
| i18next | `^27.2.10` | Required peer for react-i18next 18 |
| Express | `^5.3.0` | API framework with Node 24 support |
| Mongoose | `^9.13.1` | Requires Node `>=20.19.0` |
| Zod | `^4.6.7` | Request, configuration, and form schema validation |
| MongoDB Server | `8.0 LTS` | Replica-set deployment supports required transactions |

Patch and minor updates within these ranges may be selected during T-002 after a clean install and compatibility check. The lockfile will provide reproducible installs.

## Target folder structure

The following structure guides T-002 onward. Entries marked for later tasks are documented here and will be created only when their task begins.

```text
inventory-app/
├── client/
│   ├── src/
│   │   ├── app/             # providers, router, and application shell
│   │   ├── components/      # shared components and shadcn/ui source
│   │   ├── features/        # domain UI grouped by feature
│   │   ├── i18n/            # English and Persian resources
│   │   ├── lib/             # API client and framework integrations
│   │   └── styles/          # Tailwind entry and global styles
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/          # validated runtime configuration
│   │   ├── db/              # connection and database infrastructure
│   │   ├── middleware/      # authentication, authorization, and errors
│   │   ├── modules/         # route, service, validation, and model code
│   │   └── app.ts           # Express composition without process startup
│   ├── tests/               # server integration support and fixtures
│   └── package.json
├── docs/
│   ├── PRD.md
│   └── architecture.md
├── AGENTS.md
├── README.md
├── TASKS.md
├── codex.md
├── package.json             # npm workspace and shared commands
└── package-lock.json
```

Feature modules should keep HTTP adapters, validation, domain services, and persistence code close to their domain. Inventory mutation logic belongs in one server-side service so product routes cannot create unaudited quantity changes.

## Local development plan

### Prerequisites

- Node.js 24 LTS with npm 11
- Docker Engine with Docker Compose for the planned local MongoDB replica set
- Git

### Planned workflow

1. Install all workspace dependencies from the repository root with `npm ci` after T-002 creates a lockfile.
2. Start MongoDB as a single-node replica set through the local container configuration planned for T-002.
3. Start the Express API on `http://localhost:3000` and the Vite client on `http://localhost:5173` through the root development command planned for T-002.
4. Proxy browser requests from `/api/v1` through Vite to the local API. Client code uses relative API URLs so the same-origin production topology requires no client rewrite.
5. Use a separate test database such as `inventory_app_test`. Integration tests own their test records and must never point at a shared or production database.

Local configuration will use untracked `.env` files. T-002 will add sanitized `.env.example` templates containing variable names and safe examples only. Runtime configuration must fail with a clear, secret-free error when required values are missing or invalid.

### Planned command contract

These commands describe the intended workspace interface. T-002 and T-003 will create and verify the corresponding scripts.

| Command | Intended purpose |
|---|---|
| `npm run dev` | Run client and server development processes |
| `npm run build` | Build all workspaces |
| `npm run typecheck` | Type-check all workspaces |
| `npm run lint` | Lint all workspaces |
| `npm test` | Run automated tests |

## Cross-cutting implementation rules

- Validate untrusted input at API boundaries with Zod and enforce persistence constraints with Mongoose and MongoDB indexes.
- Keep API handlers thin. Domain services own authorization-sensitive operations and inventory invariants.
- Return structured, sanitized errors and centralize Express error handling.
- Keep secrets in environment or secret-management systems. Logs and responses must exclude credentials, JWTs, OTPs, hashes, and private configuration.
- Store timestamps in UTC and format dates and numbers in the client locale.
- Preserve English and Persian Unicode input exactly as submitted.
- Use transactions and conditional writes for stock operations so concurrent shipments cannot oversell inventory.
- Treat stock movements as append-only audit data.

## Open technical assumptions

The following choices remain unresolved and must be decided before their dependent tasks begin.

1. Whether public email registrations require verified email ownership before Admin approval or before the first password login.
2. The password hashing library and parameters, with Argon2id as the current recommendation.
3. Telegram bot ownership, hosting boundary, webhook configuration, OTP lifetime, attempt limits, and resend throttling.
4. Exact cookie names, `SameSite` and `Path` values, CSRF mechanism, refresh-token family storage, and session replay response.
5. Whether every public applicant receives the Staff role automatically.
6. Category and supplier mutation permissions for Staff.
7. Integer-cent API serialization, SKU canonicalization, and whether SKU uniqueness remains global after archive or soft deletion.
8. Idempotency-key format, storage duration, and replay behavior for stock mutations.
9. Supplier eligibility rules during Receive, including whether the supplier must already be associated with the product.
10. Behavior for a zero-delta Adjustment and zero opening quantity.
11. Audit coverage for non-stock actions, including archive, category deletion, and account-state changes.
12. Backup, audit-retention, and historical personal-data retention periods.
13. Pagination defaults, error response details, mobile breakpoints, and persisted language and theme preferences.
14. Transaction strategy for category cascade soft deletion when a category contains a large product set.

## Consequences and task boundary

T-001 establishes a reviewable foundation for T-002. It creates no runtime behavior. Package installation, workspace manifests, scripts, source directories, environment templates, container configuration, and application features remain scoped to their later backlog tasks.
