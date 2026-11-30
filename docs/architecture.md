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

**Decision** Production serves the client and `/api/v1` from one origin. The Phase 1 interview confirmed the cookie policy below. [Deployment decision](adr/0001-same-origin-production-deployment.md)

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
| Tailwind CSS | `^4.3.5` | [Client design system](design-system.md) |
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
│   │   ├── main.tsx         # mount the application
│   │   ├── App.tsx          # global providers, header and routes
│   │   ├── app/             # Header, AppRoutes and ApplicationShell
│   │   ├── components/      # shared components and shadcn/ui source
│   │   ├── features/        # domain UI grouped by feature
│   │   │   ├── auth/
│   │   │   │   ├── api.ts       # typed auth requests
│   │   │   │   ├── hooks/       # React Hook Form and TanStack Query hooks
│   │   │   │   ├── components/  # reusable forms and auth UI
│   │   │   │   └── pages/       # route-level composition and navigation
│   │   │   └── overview/
│   │   ├── i18n/            # English and Persian resources
│   │   ├── lib/             # API client and framework integrations
│   │   └── styles.css       # Tailwind entry and global styles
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

Each client feature owns its endpoint functions in `api.ts` and calls them through TanStack Query. Put React Hook Form setup and validation in feature hooks. Keep each form in a reusable feature component that accepts a submit callback, pending state and submission error. Route pages compose those components and handle navigation. Shared UI primitives live in `components/ui` and generic HTTP helpers in `lib`.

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

## Phase 1 identity decisions

Confirmed in the interview on 2026-11-29. Public registration is open through both the Email and Telegram tabs. In either flow, an applicant must set a password, verify their unique email address and receive explicit Admin approval to gain inventory access. This replaces the email-free Telegram signup described in PRD v2.0.

### Registration and User management

- Public signup creates a pending Staff User. Reject a public signup payload that supplies a role. Provision the initial Admin through the idempotent server-side seed.
- Registration reserves the email address for one User across all four statuses. For both signup methods, the Admin approval queue lists only pending applicants who have verified their email. Following a valid verification link records email ownership and shows the applicant a localized message that their request is awaiting Admin approval. The applicant stays pending until an Admin approves the request. Only then does the User gain Staff access.
- An email-unverified pending registration expires after seven days. A repeated signup during that period can request another verification email within the existing rate limits but cannot replace the stored registration data. Cleanup releases its email and provisional Telegram identity. A verified pending application awaiting Admin review has no automatic expiry.
- After the Admin's decision is saved, email the result to the applicant's verified address. An approval email confirms activation and links to the sign-in page. A rejection email tells the applicant that their request for inventory access was declined.
- After activation, a User can sign in with email and password. From their authenticated profile, they can optionally link Telegram by completing the bot challenge. Subsequent Telegram logins resolve the verified Telegram ID to that same active User.
- The verified email is immutable in the first release and appears read-only in User and Admin views. Neither role has an email-edit operation.
- Before starting the linking challenge or disconnecting Telegram, the server checks when it last verified the User's password in the current session. If that was within the past 10 minutes, the User can proceed. Otherwise the profile prompts for the current password first. A Telegram login or a session refresh does not establish password verification.
- In the first release, a User can disconnect Telegram from their profile even if they have lost access to the bot. Disconnection immediately disables future logins through that Telegram identity, including redemption of outstanding login codes. The User can still sign in with email and password, and existing authenticated inventory sessions stay open.
- An Admin can manage Users from the Users page. Suspension immediately blocks inventory access and revokes all sessions. A verification link cannot override rejection or suspension. A rejected User retains their identity and only an Admin can reopen the same record as pending.
- An Admin can promote an active, email-verified Staff User or demote another Admin. An Admin cannot change their own role. Protect the last active Admin from suspension or demotion. Role and suspension changes require password verification in the Admin's current session within the last 10 minutes.
- A Staff Invitation is separate from User records, single-use for 72 hours and replaced on resend, with at most three sends per address per hour. Redemption proves email ownership, collects the password and creates active Staff.
- Accept passwords of 12–128 characters, including Unicode and spaces, without character-class requirements. Use the `argon2` package with Argon2id, 64 MiB of memory, three iterations, parallelism one, a 16-byte random salt and a 32-byte digest.

### Authentication screens

- Both `/login` and `/register` use a centered form with Email and Telegram tabs. Email sign-in asks for email and password and links to password recovery. Email registration asks for name, email, password and password confirmation. The password hint must describe the project's 12–128 character policy.
- The Telegram tab presents a QR code, an **Open Telegram** button for the same request, instructions to press **Start** in the bot, a five-minute challenge countdown and a **Start over** action. Restarting creates a fresh request. The interview specifies entering the bot's OTP in the initiating browser. An identity already linked to an active User can sign in from either Telegram tab.
- On the Telegram registration tab, a valid OTP for an unlinked Telegram identity opens one form in the same browser with four required fields: **Name**, **Email**, **Password**, and **Confirm password**. Prefill the editable Name from the Telegram profile when available. A successful submission sends the verification link. Entering an existing email cannot link Telegram to that User or create a duplicate. After email verification and Admin approval, the User can sign in with either method.
- The **Forgot password?** link opens `/forgot-password`. The form takes an email address and offers **Send reset link** and **Back to sign in**. Send a single-use reset link to eligible active, suspended or verified-pending Users. Rejected and unverified registrations receive no email, while every request receives the same public response. The link expires after 30 minutes. Sending a new reset link invalidates the previous one. Limit reset emails to three per address in any rolling hour.

### Email and Telegram delivery

- Send verification links through Brevo SMTP using Nodemailer with environment-supplied configuration and a mocked transport in tests. Generate a random 32-byte token, store its hash, and accept it once within 24 hours. Resending invalidates the previous link. Limit verification sends to three per hour per email and three per hour per IP.
- Persist retryable email-delivery jobs. SMTP failure does not roll back registration, verification, review or recovery state. Admin-triggered delivery exposes pending or failed status and supports a safe retry.
- Verification links open `/verify-email?token=...`; that bilingual client page submits the token to `POST /auth/email/verify` and renders verified-awaiting-review, expired and already-used outcomes.
- `POST /auth/email/resend` always returns the same public response. It only replaces a token for an eligible unverified Applicant and never reveals whether an Email Identity exists or is already verified.
- Capture `en` or `fa` as the User's Preferred Language during registration and use it for identity email. The profile may change it later.
- Attempt a new Email Delivery Job immediately, then make at most five retries after approximately 1, 5, 15, 60 and 180 minutes. After the initial attempt and five failed retries, mark it failed. Registration state remains committed.
- Provision the first Admin only through `npm run seed:admin --workspace server`, using protected name, email and password input. The operation is idempotent for an existing Admin, refuses to bootstrap over pre-existing non-Admin Users and never runs during ordinary API startup.
- Use a dedicated production Telegram bot and separate credentials or a mock for development and tests. The Express webhook at `/api/v1/auth/telegram/webhook` validates Telegram's secret header and associates the sender's `from.id` with the original browser challenge. The QR code or deep link carries only a random, single-use challenge token.
- The trusted bot handler generates the OTP, stores its hash in MongoDB and sends the code through the Telegram Bot API. The User enters it in the initiating browser. The API verifies the binding, purpose, expiry, attempts and code before completing the requested operation. Only an active User can receive an inventory session.
- The single-use Telegram OTP has six digits and expires at the deadline shown by the original five-minute QR countdown. The fifth incorrect entry closes the challenge immediately. After expiry or five incorrect entries, the User can choose **Start over** to request a new code.
- Across requests for the same Telegram ID, allow at least 60 seconds between code sends and at most five sends in any rolling 60-minute window. Count the first code, resends and codes sent after **Start over** against the same limit.

### Browser sessions

- Use production cookies `__Secure-inventory_access` and `__Secure-inventory_refresh`; use `inventory_access` and `inventory_refresh` for local HTTP. Both are host-only and HttpOnly. Production adds Secure. The access JWT lasts 15 minutes with `SameSite=Lax` and `Path=/api/v1`. The refresh JWT lasts seven days with `SameSite=Strict` and `Path=/api/v1/auth`.
- Validate the origin of state-changing browser requests and use a session-bound CSRF token obtained from `GET /auth/csrf`, kept in client memory and sent in `X-CSRF-Token`. Telegram authenticates its server-to-server webhook with its secret header.
- Each login creates a separate refresh-token family. Store hashed refresh identifiers, rotate them atomically, and revoke the affected family on reuse. Coordinate refreshes across browser tabs sharing a session. Password reset and suspension revoke every family for that User.
- Limit password login to 10 failed attempts per normalized email and IP in a rolling 15-minute window, without persistent User lockout.

## Open technical assumptions

The following choices remain unresolved and must be decided before their dependent tasks begin.

1. Category and supplier mutation permissions for Staff.
2. Integer-cent API serialization, SKU canonicalization, and whether SKU uniqueness remains global after archive or soft deletion.
3. Idempotency-key format, storage duration, and replay behavior for stock mutations.
4. Supplier eligibility rules during Receive, including whether the supplier must already be associated with the product.
5. Behavior for a zero-delta Adjustment and zero opening quantity.
6. Later-phase audit coverage for archive, category deletion and supplier lifecycle actions.
7. Backup, audit-retention, and historical personal-data retention periods.
8. Pagination defaults, error response details, mobile breakpoints, and persisted language and theme preferences.
9. Transaction strategy for category cascade soft deletion when a category contains a large product set.

## Consequences and task boundary

T-001 establishes a reviewable foundation for T-002. It creates no runtime behavior. Package installation, workspace manifests, scripts, source directories, environment templates, container configuration, and application features remain scoped to their later backlog tasks.
