# Inventory Management System — Product Requirements Document (PRD)

**Version:** 2.1 — Phase 1 identity decisions

**Date:** 2026-11-29
**Repository:** https://github.com/khorshidhoseiny/inventory-app  
**Status:** Feature decisions consolidated; explicitly marked technical assumptions remain open  
**Scope:** Single warehouse, multiple users, public registration with Admin approval, two independent authentication methods, supplier management, bilingual UI

> **Decision legend:** **[CONFIRMED]** means explicitly chosen in the discovery conversation (or directly follows a chosen requirement). **[ASSUMPTION]** means a recommended implementation detail not yet confirmed. Explicit newer decisions supersede earlier PRD v1 decisions.

## 1. Product Vision and Goals

Build a full-stack, responsive inventory management application for **one warehouse**. Authorized users manage a product catalog and categories, record incoming/outgoing/corrected stock, consult immutable stock history, manage suppliers, and understand operational stock health. The interface supports **English (default, LTR)** and **Persian (RTL)**. User-entered catalog data is shown as authored without automatic translation.

### 1.1 Primary goals [CONFIRMED]

1. Maintain accurate, **nonnegative** product quantities even under concurrent requests.
2. Attribute **every committed stock quantity change** to the authenticated user in an immutable StockMovement record.
3. Support efficient quick changes in the products table and explicit Receive/Ship/Adjustment dialogs.
4. Allow role-appropriate product updates without revealing purchase costs to Staff.
5. Preserve historical records even when categories and products are operationally removed.
6. Support email/password sign-in and optional Telegram QR + OTP sign-in to the same User.
7. Require verified email ownership and Admin approval before a public applicant gains inventory access.

### 1.2 Out of scope for v2 MVP [CONFIRMED or carried forward]

Multi-warehouse inventory, orders/invoices, checkout/payment processing, financial/profit dashboards, barcode hardware, procurement orders, product translation services, supplier payments, accounting, and shipment tracking. **A Ship stock movement is not necessarily a sale.**

## 2. Stack and Architecture

| Layer | Required technology |
|---|---|
| Frontend | React.js |
| Server-state/data fetching | TanStack Query (React Query) |
| Tables | TanStack Table |
| Forms | React Hook Form |
| Styling | Tailwind CSS |
| Component system | shadcn/ui |
| API runtime | Node.js |
| HTTP framework | Express.js |
| Database | MongoDB |

**[CONFIRMED]** Use TypeScript in the React/Vite client and Express server, with React Router, react-i18next, Zod and Mongoose. The monorepo contains `client/`, `server/` and `docs/`.

**[CONFIRMED]** Serve the client and `/api/v1` from one production origin. Use replica-set-capable MongoDB for multi-document transactions. [Architecture](architecture.md)

## 3. Actors, Roles, and Account Lifecycle

### 3.1 User roles [CONFIRMED]

`ADMIN` and `STAFF`; public applicants have no application permissions until `active`.

| Capability | Admin | Staff |
|---|:---:|:---:|
| View Dashboard and nonfinancial inventory | Yes | Yes |
| View Products, Categories and Stock History | Yes | Yes |
| Add product | Yes | No |
| Edit product title, description, SKU, category, sale price | Yes | Yes |
| View or modify cost price | Yes | No |
| Modify quantity via Receive and Ship | Yes | Yes |
| Use quick +1 / -1 controls | Yes | Yes |
| Adjust stock to a specified final quantity | Yes | Yes |
| Archive and restore product | Yes | **No** |
| Create, edit, delete category | Yes | **[ASSUMPTION] No** |
| View suppliers and select supplier on Receive | Yes | Yes |
| Create, edit, soft-delete supplier | **[ASSUMPTION] Yes** | **[ASSUMPTION] No** |
| Approve/reject registrations and suspend accounts | Yes | No |
| Promote active Staff or demote another Admin | Yes | No |
| Create Staff accounts / manage Staff password resets | Yes | No |

**Important:** Roles must be enforced on the server with endpoint- and field-level authorization, not just through hidden UI actions. In particular, `costPrice` must be **omitted entirely** from Staff responses (including nested product objects, error messages, exports, and aggregates). Staff PATCH requests containing unauthorized fields must be rejected.

### 3.2 Registration/account states [CONFIRMED]

`pending`, `active`, `rejected`, `suspended`.

- **Pending** begins when a public registration is submitted. Before verifying email, the applicant sees a prompt to check their inbox. After verification, the applicant sees “Email verified. Your request is awaiting Admin approval” and appears in the Admin review queue. Both stages have status `pending` and grant no inventory access.
- **Active** authorizes sign-in and role-permitted features. For public applicants, an Admin must approve the email-verified pending record.
- **Rejected** records an Admin's decision to decline a verified application. The identity stays reserved. Only an Admin can reopen that same record as pending.
- **Suspended** blocks an existing User immediately and revokes all their sessions. An Admin may reactivate a suspended User. An email link cannot reverse suspension or rejection.

Public registration assigns `STAFF` and rejects requests that supply a role. After a review decision is saved, email the result to the verified address. Approval mail confirms activation and links to sign-in. Rejection mail tells the applicant that the access request was declined.

### 3.3 Provisioning first Admin [CONFIRMED]

Create the initial Admin through an idempotent server-side seed. Read the initial name, normalized email and password from protected environment variables or interactive standard input, never command-line arguments. Apply the normal password policy. If an Admin already exists, exit without creating another privileged User. A rerun for the same seeded Admin is a no-op; conflicting existing identity data fails safely.

An Admin can promote an active, email-verified Staff User to Admin or demote another Admin to Staff. An Admin cannot change their own role or suspend their own account, even if other Admins exist. Protect the last active Admin from demotion and suspension, including concurrent operations. Revoke all sessions on promotion or demotion and require a new sign-in. Role changes and suspension/reactivation require a successful password check in the Admin's current session within the last 10 minutes.

An Admin can invite a Staff member by name and email. Keep the invitation separate from User records until redemption. The single-use invitation expires after 72 hours. Sending a replacement invalidates its predecessor and is limited to three invitations per address per hour. An existing User email cannot be invited. Public email registration must not create a User while an invitation is live; respond generically without sending verification mail. Retry a failed delivery using the same still-valid link; replacing it creates a new invitation and consumes the rolling limit. Invitation lifecycle and mail delivery status are separate. Redeeming the link proves email ownership, lets the recipient set and confirm a password, and creates an active Staff User because the Admin already authorized access. Admins may revoke unused invitations without deleting their history. A valid invitation reserves its normalized email against both public signup methods until redeemed, expired or revoked; public responses must not enumerate invitations or Users. Acceptance uses read-only name/email, password confirmation and secure automatic sign-in; the Staff member lands on the Dashboard (the existing protected landing route until the Dashboard ships). The Admin can select English or Persian for the invitation, defaulting to the current UI language; acceptance initially uses that locale.

## 4. Registration and Login Methods

### 4.1 Email + Password [CONFIRMED]

On the Email tab of `/register`, collect **Name**, **Email**, **Password** and **Confirm password** together. Trim the name, preserve its Unicode text and require 1–100 characters. Trim and lowercase the email before validation and uniqueness checks, with a maximum length of 254 characters. Require matching passwords of 12–128 characters, including Unicode and spaces, without character-class rules. Use the maintained `argon2` package and Argon2id with 64 MiB of memory, three iterations, parallelism one, a 16-byte random salt and a 32-byte digest. Lock the compatible package release in the workspace lockfile.

Both registration tabs use the same submission and approval rules. Reserve one normalized email address per User across all statuses and reject duplicate registrations. A successful submission creates a pending Staff User and sends a verification link through Brevo SMTP using Nodemailer. Store only the hash of the random 32-byte verification token. The link is single-use, valid for 24 hours and replaced on resend. Limit verification emails to three per address and three per IP per hour. Clicking the valid link verifies the address and admits the pending application to Admin review (§3.2).

Keep an email-unverified pending registration for seven days. During that period, a repeated signup with the same normalized email returns the same public “Check your email” outcome, may send a rate-limited replacement verification link, and never replaces the stored name, password hash or provisional Telegram identity. After seven days, remove the unverified registration and release its email and provisional Telegram identity. Email-verified applications awaiting Admin review do not expire automatically.

On the Email tab of `/login`, verify the email and password and issue the session cookies in §5 only for an active User.

### 4.2 Telegram QR + OTP [CONFIRMED]

1. In the Telegram tab of `/register` or `/login`, show the QR code, **Open Telegram** link, instructions to press **Start** in the bot, a five-minute countdown and **Start over**.
2. The trusted bot handler associates the authenticated Telegram `from.id` with the original browser challenge and sends an OTP. The User enters the code in that browser. Scanning the QR or pressing Start alone grants no access.
3. For an unlinked identity on the registration tab, successful OTP verification opens **one form** with **Name**, **Email**, **Password** and **Confirm password**. Prefill Name from the Telegram profile's first and last names when available and allow the applicant to edit it. Submit all four fields together using the verified Telegram identity bound to this registration. Apply the same email uniqueness, verification, pending queue and Admin decision rules as email signup. An existing email cannot create a second User or automatically link Telegram to its owner.
4. For an identity already linked to an active User, either Telegram tab signs in to that same User after OTP verification. Subsequent Telegram sign-ins require no email or password entry. The login tab authenticates existing Users. Users in any non-active status receive no inventory session. Signing in on a new device keeps existing sessions available.

### 4.3 Optional linking of Telegram [CONFIRMED]

An active User can connect Telegram in Profile/Security by proving control of the Telegram identity with the browser-bound bot challenge. Before starting a link or disconnecting Telegram, verify that the current session has a successful password check within the last 10 minutes. Otherwise prompt for the current password. Session refresh and Telegram login do not establish this proof.

Each Telegram ID belongs to at most one User. Reject collisions, including concurrent link attempts. Users can disconnect Telegram from their profile even if they have lost access to the bot. This disables future Telegram sign-ins and invalidates outstanding login codes for that link. Email/password access remains available. Existing authenticated inventory sessions remain signed in.

The verified email is immutable in the first release. Profile/Security displays it but neither the User nor an Admin can edit it. An applicant who submitted an incorrect address must let the unverified request expire or have the request rejected, then register again with the correct email.

### 4.4 Password recovery [CONFIRMED]

The **Forgot password?** link opens `/forgot-password` with an email field, **Send reset link** and **Back to sign in**. Recovery uses a link sent to the verified email address through Nodemailer and Brevo SMTP. Return the same public response whether or not the address belongs to a User. Send recovery mail for active Users, suspended Users, and email-verified pending applicants. A reset does not change status, so suspended Users remain blocked and pending applicants remain pending. Do not send recovery mail for rejected Users or email-unverified registrations. An Admin may initiate this email flow for eligible Staff.

Reset links are single-use and expire after 30 minutes. Sending a fresh link invalidates its predecessor. Limit reset emails to three per address in any rolling hour. A successful reset revokes all sessions and retains the User's status.

Persist an email-delivery job for verification, invitation, review outcome and password recovery messages. A database state change is not rolled back when Brevo is temporarily unavailable. Retry failed jobs with bounded backoff, expose pending or failed delivery to the initiating Admin where applicable, and allow a safe manual retry. A resend still follows the relevant replacement and rate-limit rules.

For verification, the email link opens `/verify-email?token=...` and the client redeems it through the API. Resend uses one generic public response regardless of identity state. Store the registration language (`en` or `fa`) as the User's preferred language for identity email. Attempt delivery immediately and make at most five retries after approximately 1, 5, 15, 60 and 180 minutes before marking the durable job failed. Create the first Admin only through the explicit idempotent workspace seed command; never seed during normal API startup.

### 4.5 OTP and Telegram integration controls [CONFIRMED]

- Use a dedicated production bot and separate credentials or a mocked bot in development and tests. The Express HTTPS webhook validates Telegram's secret header before trusting the update.
- The QR and clickable link carry a random, single-use challenge token. Bind the challenge to the originating browser and purpose (`signup`, `login` or `link`). Hash random verification, reset, invitation and challenge tokens with SHA-256. The trusted bot handler generates a six-digit OTP and stores a keyed HMAC-SHA-256 digest using an environment secret before sending it through the Telegram Bot API. Only the application server may issue an inventory session.
- Accept the OTP once, before the end of the original five-minute countdown. The fifth incorrect entry closes the challenge. **Start over** invalidates the old challenge and starts a fresh one. Handle expiry, abandoned challenges and bot delivery failure in the UI.
- Allow at least 60 seconds between code sends to the same Telegram ID and at most five sends per ID in any rolling hour, including first sends, resends and restarts. A resend for a challenge invalidates its previous code. Enforce expiry, attempt and delivery limits on the server across requests.
- Keep raw codes, credentials and JWTs out of logs and QR payloads. Return only sanitized challenge progress to the initiating browser.

## 5. JWT Sessions and Secure Cookies

**[CONFIRMED]** A successful login through either method returns the **Access JWT** and **Refresh JWT** as two separate `Set-Cookie` response headers. Neither token is sent as a JavaScript-readable response value or stored in localStorage/sessionStorage.

| Property | Requirement |
|---|---|
| Access JWT lifetime | **15 minutes** [CONFIRMED] |
| Refresh JWT lifetime | **7 days** [CONFIRMED] |
| Storage | Separate `HttpOnly` cookies [CONFIRMED] |
| Production transport | HTTPS, `Secure` cookies [CONFIRMED] |
| Rotation | Refresh token replaced and predecessor invalidated on each refresh [CONFIRMED] |
| Logout | Revoke active refresh session; remove cookies [CONFIRMED] |
| Suspension | Revoke **all** user sessions; block access immediately [CONFIRMED] |
| Password reset | Revoke all sessions [CONFIRMED] |

**[CONFIRMED] Cookie policy.** In production, use host-only, HttpOnly and Secure cookies named `__Secure-inventory_access` and `__Secure-inventory_refresh`. Access uses `SameSite=Lax` and `Path=/api/v1`. Refresh uses `SameSite=Strict` and `Path=/api/v1/auth`. Local HTTP uses `inventory_access` and `inventory_refresh` without the Secure prefix or flag through the Vite proxy.

**[CONFIRMED] Session model.** Each login creates a separate refresh-token family. Persist hashed refresh identifiers, expiry and revocation data. Rotate atomically and revoke the affected family on reuse. Coordinate browser tabs sharing a session. Check current User status and session revocation on protected requests. Ordinary logout revokes the current session only. Password reset and suspension revoke every User session. Telegram disconnection preserves existing sessions.

Validate the origin of state-changing browser requests and require a session-bound CSRF token in `X-CSRF-Token`. Expose it through `GET /auth/csrf`, keep it in client memory and rotate it with the authenticated session. Do not place it in localStorage or sessionStorage. The Telegram webhook uses its own secret-header check.

Rate-limit password login by normalized email and IP to 10 failed attempts in a rolling 15-minute window. Return the same invalid-credentials response for an unknown email and a wrong password. Apply the rate limit without persistently locking the User. After a correct password, return localized status feedback for pending, rejected or suspended Users without issuing cookies.

## 6. Information Architecture and Pages

**[CONFIRMED]** Primary pages: Dashboard, Products, Categories, Stock Movements, Archived, Suppliers. Additional necessary screens: Login, Registration, Registration Status, Profile/Security, and Admin Users.

**[ASSUMPTION]** Routes:

- `/dashboard`
- `/products`
- `/categories`
- `/stock-movements`
- `/archived`
- `/suppliers`
- `/users` (Admin)
- `/profile`
- `/login`, `/register`, `/registration-status`, `/forgot-password`

### 6.1 Dashboard [CONFIRMED]

Cards: **Total Active Products**, **Total Active Categories**, **Low Stock Products**, **Out of Stock Products**. Sections: **Low Stock Alerts**, **Recent Stock Movements**. No financial value/profit KPIs for MVP. Archived and soft-deleted records are excluded from operational counts. **[ASSUMPTION]** Paginate/truncate the recent movements feed and link to the full page.

### 6.2 Products [CONFIRMED]

- Search by **title, SKU, description**; filter by **stock status** and **category**.
- Server-side sorting on **title, quantity, sale price**; server-side pagination with sizes **10, 20, 50**.
- Columns include product title, SKU, category, sale price, quantity, stock status, and authorized actions. Admin can additionally view/edit cost price.
- Admin: add, edit, archive, stock history; Staff: edit allowed fields and perform stock actions, but **no archive/restore**.
- **Quick `+`/`−`** immediately changes quantity by exactly one, records the actor and movement, and shows a Toast; no confirm dialog. Disable repeated actions during pending request on the affected row to reduce accidental duplicate clicks; backend idempotency remains authoritative.
- Centered **Dialog** for product create/edit; centered **Dialog** for Receive/Ship/Adjustment; stock history appears in a centered Dialog.
- After creation, quantity is **read-only** in Edit Product; changes must use stock operations.
- Product search/sorting is Unicode-safe; user-entered Persian or English fields are displayed unchanged.

### 6.3 Categories [CONFIRMED]

- Display each category as a Card containing title, description, number of active products and authorized Edit/Delete actions.
- Delete requires a centered confirmation Dialog warning that **all products in the category will be removed from operational views** (including archived products), and preferably displays the affected count.
- Category and associated products are **soft-deleted**, never physically removed as part of normal operation; historical movements remain readable by authorized audit queries.
- **No Category Restore UI**; deletion is operationally irreversible to normal users even though data is retained for audit.
- **[ASSUMPTION]** Admin-only category mutations; a deleted category cannot be assigned to a new or edited product.

### 6.4 Stock Movements [CONFIRMED]

Required visible columns: **Product**, **Change**, **On Hand**, **By**, **Note**, **Reason**, **Date**.

- Change uses signed values, e.g. `+3`, `−1`.
- On Hand is **quantity after** the movement.
- By displays the stored User reference and historical actor snapshot. For a snapshot missing email, use the recorded Telegram username if available, otherwise the stable User identifier.
- Reason: Receive, Ship, Adjustment, or Initial Stock. **Source** distinguishes a quick table action from a modal action (without turning quick actions into a different inventory reason).
- Filters: search, reason and date range; pagination and descending chronological default [ASSUMPTION].
- Movements cannot be edited or deleted. Corrections require a subsequent authorized Adjustment.
- Stock history Dialog on Product displays movements for that product, including the movement actor.

### 6.5 Archived [CONFIRMED]

Archived products disappear from active Products views and appear in Archived. Archiving a product with positive quantity is allowed. Quantity and movements are retained; stock operations are forbidden while archived. **Only Admin** can archive and restore. Products soft-deleted through Category deletion are not restorable from Archived UI.

### 6.6 Suppliers [CONFIRMED + ASSUMPTIONS]

Standalone Suppliers page **[ASSUMPTION: confirmed direction, detailed UX inferred]** with supplier list/cards, search, Add, Edit, and Soft Delete. Product may reference **multiple suppliers**, and one supplier may serve multiple products (**many-to-many**). Supplier selection on Receive is **optional**, and the chosen supplier reference is written to the StockMovement.

**[ASSUMPTION]** Deleting a supplier prevents new selection but does not invalidate historical product links or movement audits. Staff can view suppliers and select them on receipts; Admin manages supplier records.

### 6.7 Authentication, Profile, Admin Users [CONFIRMED]

- The centered Login and Registration forms have Email and Telegram tabs. Both registration paths use the four fields in §4. The Telegram path displays them after OTP verification for a new identity.
- Registration Status distinguishes “Check your email” from “Awaiting Admin approval.” Provide both English LTR and Persian RTL states.
- The Admin Users page separates the verified pending review queue from general User management. It supports review decisions, Staff invitations, suspension/reactivation, reopening a rejected application and initiating email password recovery. It does not edit a User's email.
- Profile/Security shows User status and the read-only verified email, and offers Telegram linking and disconnection under the recent-password rule in §4.3.

### 6.8 T-006 interview decisions and shared layout [CONFIRMED]

The approved [T-006 implementation plan](T-006-implementation-plan.md) records all 19 interview decisions, including the five sequential delivery patches. It supplements the original requirements; its explicitly proposed technical details remain proposals until implemented and verified.

- One shared Admin/Staff application shell, role-aware navigation, desktop collapsible sidebar with persisted preference, mobile modal navigation, mirrored RTL/LTR, breadcrumbs, theme/language switches and account menu. Keep unimplemented routes out of navigation. Public auth and the existing public overview remain available.
- Admin Users has All Users (default), Review Queue with verified-pending count and Invitations. Four clickable server-derived cards summarize total, active, verified pending and suspended accounts. Unverified pending accounts are read-only. User rows show name/avatar initials, email, role, status, email verification, creation date, last login and permitted actions.
- Server-side search by name/email, combined role/status/verification filters, name/creation-date sorting, newest first by default, page sizes 10/20/50 (default 10), URL state and reset to page one on filter changes; debounce search by 300 ms. No bulk mutations. Use TanStack Table and Query, contextual shadcn Skeletons, localized empty/error states and safe pending states.
- Use row DropdownMenu, read-only details Sheet, direct Approve/Reject actions in the review queue, centered confirmations and password proof dialogs, React Hook Form/Zod and Sonner. No audit Activity UI in this release. Audit records remain append-only.
- Rejection reason is optional, private to Admin audit metadata, and omitted from email. Reopening retains verified identity and sends no email. Notify on approval, rejection, role changes, suspension and reactivation using the User's stored locale. Mail failure never reverses the account decision. T-006 mail uses at most three automatic retries with increasing delay and safe manual retry; retain the existing five-retry verification policy. Invitation retry uses the same valid link; replacement issues a fresh link and invalidates the predecessor. Store lifecycle and delivery state separately.
- Track nullable `lastLoginAt` for successful sign-in (including invitation auto-login and later Telegram sign-in), never token refresh. Show localized relative time, exact timestamp on hover/focus and a never-signed-in state.

## 7. Pricing and Catalog Rules

### 7.1 Product data [CONFIRMED]

- `title` required; `description` optional.
- `sku` required and globally unique.
- `category` required and must reference an active category.
- `costPrice` and `salePrice` required; USD; neither may be negative.
- `quantity` integer, initially zero or greater; never negative.
- `createdAt` / `updatedAt` tracked.
- `suppliers`: zero or more supplier references; no duplicate suppliers in one product.
- **No `title.en`/`title.fa` fields**: Product/Category/Supplier names and descriptions are stored and shown **exactly in the language typed by the user**, whether Persian, English, or mixed.

**[ASSUMPTION]** Represent money internally as integer USD cents and serialize externally as two-decimal strings; do not store currency values as binary floating-point. Keep SKU uniqueness across archived and soft-deleted products to protect historical references. Normalize SKU casing/whitespace before uniqueness checks; preserve a readable display SKU where appropriate.

### 7.2 Stock status [CONFIRMED]

- **Out of Stock:** `quantity === 0`
- **Low Stock:** `1 <= quantity <= 5`
- **In Stock:** `quantity > 5`

A uniform fixed threshold of **5** is used; no per-product low-stock threshold in MVP.

### 7.3 Pricing interpretation [CONFIRMED]

`costPrice` = product purchase/unit acquisition cost; `salePrice` = product sale/list price. These values exist on the product, but dashboard does **not** compute Profit Per Unit, Potential Gross Profit, Revenue, or detailed financial KPIs. Ship does **not** imply a sale. Staff must not see `costPrice`.

## 8. Stock Operations and Domain Invariants

### 8.1 Receive [CONFIRMED]

- Centered dialog; `amount` positive integer, default `1`; `note` optional.
- Optionally select a supplier from suppliers associated with the product **[ASSUMPTION: association restriction]**.
- New quantity = old quantity + amount.
- Movement: positive `change`, `reason=RECEIVE`, `source=MODAL`, optional supplier, actor User ref and snapshot.

### 8.2 Ship [CONFIRMED]

- Centered dialog; `amount` positive integer, default `1`; `note` optional.
- New quantity = old quantity − amount. Reject if insufficient stock.
- Movement: negative `change`, `reason=SHIP`.
- No sales accounting is created.

### 8.3 Adjustment [CONFIRMED]

- **Admin and Staff** may adjust stock.
- User enters **final on-hand quantity**, a nonnegative integer. Server calculates `change = targetOnHand − previousQuantity`.
- **Note is optional** (newer explicit decision overrides earlier mandatory note).
- Movement: `reason=ADJUSTMENT`; store both previous and resulting quantities and signed delta.
- **[ASSUMPTION]** A zero-delta adjustment returns a no-change outcome and creates no StockMovement because the quantity has not changed.

### 8.4 Quick +1 / -1 [CONFIRMED]

- Immediate operation from Products table, no modal.
- Quick + records `change=+1`, `reason=RECEIVE`, `source=QUICK_ACTION`.
- Quick − records `change=-1`, `reason=SHIP`, `source=QUICK_ACTION`.
- Default quick action note is empty. Current actor and exact time are recorded by server.
- Backend rejects quick − if on hand is zero; the UI displays error Toast and refetches accurate quantity.

### 8.5 Initial stock [CONFIRMED]

- On product creation, a positive opening quantity creates `INITIAL_STOCK` with `previousQuantity=0`, `change=initialQuantity`, `onHand=initialQuantity`, and the creating User ref.
- **[ASSUMPTION]** Opening quantity zero yields no movement; quantity remains zero.

### 8.6 Non-negotiable invariants [CONFIRMED]

1. No mutation can set an active product quantity below zero.
2. No direct quantity PATCH; stock changes go through Receive, Ship, Adjustment or Quick endpoints.
3. Every committed quantity change and its movement record are committed **atomically**.
4. Every movement references a User, stores actor snapshot, and captures previous/current stock state.
5. Movement records are append-only and immutable; API exposes no edit/delete endpoint.
6. Stock operations are blocked for archived, soft-deleted products or products whose category has been deleted.
7. Concurrency does not lose updates or permit overselling; use conditional atomic updates inside transaction and retry write conflicts carefully.
8. **[ASSUMPTION]** Mutating stock requests accept idempotency keys to prevent duplicate changes on network retry.

## 9. Data Model (MongoDB — Logical Schemas)

Types below describe application data, not literal Mongoose syntax. All models have MongoDB `_id` identifiers and appropriate indexes.

### 9.1 `User`

```ts
interface User {
  _id: ObjectId;
  name: string;
  email: string;                          // normalized and globally unique
  emailVerifiedAt?: Date | null;
  passwordHash: string;
  telegramUserId?: string | null;         // from verified Telegram API update
  telegramUsername?: string | null;
  role: 'ADMIN' | 'STAFF';
  status: 'pending' | 'active' | 'rejected' | 'suspended';
  authMethods: Array<'password' | 'telegram'>; // password plus Telegram when linked
  approvedBy?: ObjectId | null;
  approvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

Enforce a unique index on normalized email across all statuses and a unique partial index on an assigned Telegram user ID. Record email verification separately from Admin approval (`approvedAt` and `approvedBy`). Keep an unredeemed Staff invitation or an unfinished Telegram challenge separate from a registered User. A pending applicant can enter the review queue only when `emailVerifiedAt` is present. Track the seven-day expiry of an unverified pending registration and clean it up without affecting verified pending applications.

### 9.2 `Category`

```ts
interface Category {
  _id: ObjectId;
  title: string;             // as entered: Persian or English
  description?: string;
  deletedAt?: Date | null;
  deletedBy?: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}
```

### 9.3 `Supplier`

```ts
interface Supplier {
  _id: ObjectId;
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

**[ASSUMPTION]** Supplier email is a contact field, not a unique account credential. Do not expose contact information to unauthorized external/public requests.

### 9.4 `Product`

```ts
interface Product {
  _id: ObjectId;
  title: string;
  description?: string;
  sku: string;
  category: ObjectId;           // ref Category
  suppliers: ObjectId[];        // refs Supplier; many-to-many
  costPriceCents: number;       // Admin-only field
  salePriceCents: number;
  quantity: number;
  archivedAt?: Date | null;
  archivedBy?: ObjectId | null;
  deletedAt?: Date | null;      // category cascade soft delete
  deletedBy?: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}
```

`quantity` is maintained exclusively by the inventory service. MongoDB unique index on canonical SKU. Index fields used by search, active/archive filter, category, quantity and sorting.

### 9.5 `StockMovement`

```ts
interface StockMovement {
  _id: ObjectId;
  product: ObjectId;           // ref Product — required
  user: ObjectId;              // ref User — REQUIRED for attribution
  actorSnapshot: {
    name: string;
    email?: string | null;
    telegramUsername?: string | null;
  };
  productSnapshot: {
    title: string;
    sku: string;
  };
  supplier?: ObjectId | null; // optional ref Supplier, on Receive
  supplierNameSnapshot?: string | null;
  reason: 'RECEIVE' | 'SHIP' | 'ADJUSTMENT' | 'INITIAL_STOCK';
  source: 'MODAL' | 'QUICK_ACTION' | 'INITIAL_CREATE';
  change: number;              // signed integer
  previousQuantity: number;
  onHand: number;              // after transaction
  note?: string;
  createdAt: Date;
}
```

**[CONFIRMED]** This includes an explicit `user` reference **and** actor snapshot. Snapshots preserve readable audit data even if names, SKU, supplier names or user contact details later change. Stock movements remain queryable for audit even when product/category records are soft-deleted.

### 9.6 `AuthSession` [ASSUMPTION: implementation model needed for confirmed JWT rotation]

```ts
interface AuthSession {
  _id: ObjectId;
  user: ObjectId;
  refreshJtiHash: string;
  tokenFamilyId: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  lastUsedAt?: Date;
  lastPasswordVerifiedAt?: Date; // current session's successful password check
  createdAt: Date;
}
```

Record family/session revocations and ensure rotation is single-use. **[ASSUMPTION]** Create a TTL index for expired sessions in addition to explicit revocation logic; TTL cleanup must not replace authorization checks.

### 9.7 `TelegramVerification` [ASSUMPTION: implementation model needed for chosen QR + OTP flow]

```ts
interface TelegramVerification {
  _id: ObjectId;
  purpose: 'signup' | 'login' | 'link';
  browserChallengeHash: string;
  deepLinkTokenHash: string;
  otpHash?: string;
  telegramUserId?: string;
  targetUser?: ObjectId | null;
  attempts: number;
  expiresAt: Date;
  consumedAt?: Date | null;
  createdAt: Date;
}
```

Bind OTP verification to the originating browser and intended operation. For a new registration, retain server-verifiable proof of the Telegram ID until the four-field form is submitted. Consume that proof once. Enforce the per-ID send limit across fresh challenges as well as resends. Expired challenge records can be cleaned up with a TTL index.

### 9.8 Email verification and password reset tokens

Store a token hash bound to a User, purpose, expiry and redemption state. A verification token proves email ownership. A reset token permits changing the password. Redemption and replacement are single-use per purpose. Apply the distinct expiry and resend limits in §§4.1 and 4.4.

### 9.9 `AuditEvent` [CONFIRMED for identity and access]

Store append-only audit events for first-Admin provisioning, email verification, registration approval/rejection/reopening, Staff invitation redemption, suspension/reactivation, role changes, password reset, Telegram link/disconnection, successful login/logout and refresh-token replay response. Record event type, timestamp, actor User when present, subject User when present, and sanitized metadata. Never record passwords, password hashes, raw tokens, OTPs, SMTP credentials or Telegram bot secrets.

Later phases may add product, category and supplier lifecycle events to the same model. Audit retention remains a deployment decision.

## 10. REST API Contract (Draft v2)

All application routes under `/api/v1`. JSON response envelope **[ASSUMPTION]**: `{ data, meta? }` on success; `{ error: { code, message, details? } }` on failure. Cookie-authenticated endpoints enforce origin/CSRF requirements, role checks, rate limits and field-level validation.

### 10.1 Registration, authentication and profile

| Method | Endpoint | Purpose | Notes |
|---|---|---|---|
| POST | `/auth/register/email` | Submit four-field registration form | Reserve unique email, create pending Staff and send verification email |
| POST | `/auth/email/verify` | Redeem verification token | Mark email verified and make pending application eligible for review |
| POST | `/auth/email/resend` | Request another verification email | Rate-limited replacement of previous verification link |
| POST | `/auth/login/password` | Sign in with email and password | Active User only, two session cookies |
| POST | `/auth/telegram/challenges` | Start signup, login or authenticated linking | Browser-bound QR and deep link, subject to delivery limits |
| GET | `/auth/telegram/challenges/:id` | Read sanitized challenge state | Only the initiating browser can read progress |
| POST | `/auth/telegram/verify-otp` | Redeem code in its originating browser | For signup, return a one-use continuation for a new identity, or sign in an already-linked active User. For login, require a linked active User |
| POST | `/auth/register/telegram` | Finish signup with four required fields | Consume verified signup continuation, reserve unique identities and send verification email |
| POST | `/auth/invitations/accept` | Redeem a Staff invitation | Single-use within 72 hours; create active Staff after password setup |
| POST | `/auth/refresh` | Refresh JWT session | Rotate refresh cookie atomically |
| POST | `/auth/logout` | Logout current session | Revoke refresh family/current session |
| GET | `/auth/csrf` | Obtain a session-bound CSRF token | Client keeps it in memory |
| GET | `/auth/me` | Current authenticated user | No password hash / sensitive token |
| POST | `/auth/password/forgot` | Request a reset email | Generic response and a maximum of three sends per address per hour |
| POST | `/auth/password/reset` | Redeem the latest single-use email link | 30-minute expiry, revoke all sessions on success |
| POST | `/auth/reauthenticate` | Verify the current password | Record a successful proof in this session |
| POST | `/profile/link-telegram` | Complete an authenticated link challenge | Recent password proof, verified Telegram ID and uniqueness check |
| DELETE | `/profile/link-telegram` | Disconnect Telegram | Recent password proof, invalidate outstanding codes for the link |
| POST | `/auth/telegram/webhook` | Receive Telegram Bot API events | Protected webhook secret; publicly routed but verified |

**[ASSUMPTION]** Endpoint names may be refined during implementation. Each signup continuation and linking proof is scoped to its purpose. Both sign-in methods enforce the active-User check.

### 10.2 Products and inventory

| Method | Endpoint | Role | Meaning |
|---|---|---|---|
| GET | `/products` | Admin, Staff | Search/filter/sort/paginate active products |
| GET | `/products/:id` | Admin, Staff | Details with role-appropriate fields |
| POST | `/products` | Admin | Create product, opening stock movement if positive |
| PATCH | `/products/:id` | Admin, Staff | Role-specific editable fields; no quantity patch |
| POST | `/products/:id/archive` | Admin | Archive product |
| POST | `/products/:id/restore` | Admin | Restore archived product |
| GET | `/archived/products` | Admin, Staff [ASSUMPTION] | List archived non-deleted products |
| GET | `/products/:id/movements` | Admin, Staff | Stock history dialog |
| POST | `/products/:id/stock/receive` | Admin, Staff | Amount, optional note/supplier |
| POST | `/products/:id/stock/ship` | Admin, Staff | Amount, optional note |
| POST | `/products/:id/stock/adjust` | Admin, Staff | Final quantity, optional note |
| POST | `/products/:id/stock/quick-increase` | Admin, Staff | Exactly +1 |
| POST | `/products/:id/stock/quick-decrease` | Admin, Staff | Exactly −1 if available |
| GET | `/movements` | Admin, Staff | History search/filter/pagination |
| GET | `/dashboard/summary` | Admin, Staff | Operational KPI cards + alerts/feed |

### 10.3 Categories and suppliers

| Method | Endpoint | Role | Meaning |
|---|---|---|---|
| GET | `/categories` | Admin, Staff | Active category cards/search |
| POST | `/categories` | Admin [ASSUMPTION] | Create |
| PATCH | `/categories/:id` | Admin [ASSUMPTION] | Edit |
| DELETE | `/categories/:id` | Admin [ASSUMPTION] | Soft-delete category and all linked products |
| GET | `/suppliers` | Admin, Staff | Active suppliers/search |
| POST | `/suppliers` | Admin [ASSUMPTION] | Create |
| PATCH | `/suppliers/:id` | Admin [ASSUMPTION] | Edit |
| DELETE | `/suppliers/:id` | Admin [ASSUMPTION] | Soft-delete; retain audit links |

### 10.4 Admin Users

| Method | Endpoint | Meaning |
|---|---|---|
| GET | `/users` | Filter Users by status and role. The approval queue contains only verified pending applicants |
| POST | `/users` | Invite Staff by name and email |
| POST | `/users/:id/approve` | Verified pending → active. Email activation notice with sign-in link |
| POST | `/users/:id/reject` | Verified pending → rejected. Email the review outcome |
| POST | `/users/:id/reopen` | Rejected → pending on the same User record |
| POST | `/users/:id/suspend` | Active → suspended. Revoke all sessions |
| POST | `/users/:id/reactivate` | Suspended → active |
| PATCH | `/users/:id/role` | Promote active verified Staff or demote another Admin |
| POST | `/users/:id/revoke-sessions` | Revoke all existing sessions without changing account role or status |
| POST | `/users/:id/reset-password` | Initiate email recovery for Staff |

These routes require an active Admin. Guard status and role transitions server-side, including the verified-email prerequisite for approval, prohibition on changing one's own role, and protection for the last active Admin. **[CONFIRMED in T-006 interview]** Paginate, filter and sort the Users list on the server as specified in §6.8.

### 10.5 Query, validation and errors

- Products: `?search=&stockStatus=&categoryId=&sortBy=title|quantity|salePrice&sortDir=asc|desc&page=1&limit=10|20|50`.
- Movements: `?search=&reason=&from=&to=&page=&limit=`; use product title and SKU snapshots where appropriate.
- Validate ObjectId, finite monetary values and maximum string sizes; reject unknown or forbidden mutation fields.
- Common errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `422 INSUFFICIENT_STOCK`, `429 RATE_LIMITED` **[ASSUMPTION: names/status mapping]**.
- Never leak JWTs, password hashes, OTPs, cost price to Staff, or private Telegram identifiers in public error output.

## 11. i18n and RTL/LTR Requirements

**[CONFIRMED]** UI is fully bilingual: **English (default, LTR)** and **Persian/Farsi (RTL)**. Navigation, form labels, validation, Toasts, confirmation dialogs, empty/error states, charts (if later added), pagination and account-status copy require translation. Switching language changes `lang` and `dir` on the application root; layout mirrors correctly without mirroring numeric data, product SKUs, email addresses, dates or icons that should not be reversed.

**[CONFIRMED]** Database user-entered text is **not translated** and has single string fields. E.g., a user entering `موس بی‌سیم` sees exactly that text in either language mode; a user entering `Wireless Mouse` sees that string in either language mode. Unicode input and mixed Persian/English text must remain readable.

**[ASSUMPTION]** Persist language/theme preference locally or on User profile where available; use locale-aware date/number display, but retain **USD** as money currency for both languages and keep storage in locale-neutral UTC timestamps. Product title entry is not required in both languages.

## 12. UI/UX and Accessibility

- Responsive **desktop, tablet, mobile** UI; table may scroll horizontally on small screens.
- **Light / Dark** themes with keyboard-accessible toggle.
- **Centered Dialog (Option A)** for Add/Edit Product, stock operations, history and confirmation (not side drawers).
- Toast for stock success/failure; clear loading states and prevent accidental duplicated submissions.
- Accessible form validation, focus management in dialogs, keyboard sorting/row actions, suitable contrast in both themes, and text alignment suited to RTL.
- Security-related pages show public-signup status without accidentally enabling access while pending.
- **[ASSUMPTION]** Default timezone-neutral API timestamps; client formats dates per selected locale and selected user timezone. Preserve createdAt audit precision.

## 13. Security and Data Protection

1. Hash passwords using Argon2id with the parameters in §4.1.
2. Never return `passwordHash`, OTP hashes, raw JWTs in JSON, or private User status information to unauthorized clients.
3. Issue tokens using **Set-Cookie** with `HttpOnly` and production `Secure`, not a custom response header accessible to JavaScript.
4. Protect mutating cookie-authenticated requests against CSRF, and restrict CORS with credentials.
5. Validate authorization *and individual fields* on every endpoint. Staff attempts to send costPrice or archive operations fail.
6. Recheck `active` state and revocation for authenticated operations; suspension invalidates all sessions promptly.
7. Rotate refresh tokens and detect replay, including concurrent refresh attempts.
8. Enforce OTP expiry, attempt limits, challenge binding, one-time use, and webhook authenticity.
9. Public registration must not permit self-assignment of Admin role.
10. Enforce global email uniqueness and a unique partial index for linked Telegram identities. Reject identity conflicts at the persistence boundary.
11. Keep immutable inventory audit history despite soft deletions; adopt explicit backup and retention policy **[ASSUMPTION TBD]**.
12. Store JWT signing keys, Telegram bot and webhook secrets, SMTP credentials and database credentials in protected configuration.

## 14. Acceptance Criteria and Test Plan

### 14.1 Authentication and registration

- [ ] In either language, public email signup submits name, email, password and confirmation in one form. The pending Staff User receives a verification email. Public role fields are rejected.
- [ ] Telegram signup shows QR/deep link and countdown. After a valid browser-bound OTP, an unlinked identity sees the same four fields together. Completing the form creates one pending Staff User. A linked active identity signs in from either Telegram tab.
- [ ] Duplicate email submissions, including concurrent ones across signup methods, never create a second User or link Telegram to the owner of the entered email.
- [ ] The latest verification link is single-use and valid for 24 hours. Both three-per-hour verification limits apply. Only email-verified pending registrations appear in the Admin queue. Only Admin approval activates public Staff access.
- [ ] Approval and rejection each send the matching email. Only approval mail includes the activation notice and sign-in link. Reopening a rejected application reuses the same User. An Admin can promote active verified Staff or demote another Admin, cannot change their own role, and cannot demote or suspend the last active Admin. Role and suspension changes require a password check in the current session within 10 minutes.
- [ ] Wrong-browser, expired and replayed codes fail. The bot delivers a six-digit, single-use OTP. The fifth failed entry ends the request. The five-minute deadline, 60-second send interval and rolling five-send hourly limit also apply across restarts.
- [ ] Active Users sign in by password or linked Telegram and receive the two named HttpOnly JWT cookies in §5. Multiple devices coexist. Ten failed password attempts per email and IP in 15 minutes are rate-limited without persistent account lockout. Non-active Users receive no inventory session through either method.
- [ ] Profile linking and unlinking use the current session's password proof from the last 10 minutes. A disconnected identity and its outstanding login codes cannot authenticate. Email/password sign-in remains available.
- [ ] The verified email is read-only in Profile and Admin Users. No API accepts an email change in the first release.
- [ ] Recovery uses the latest email link once within 30 minutes and permits three sends per address per rolling hour. Active, suspended and verified-pending Users are eligible. Rejected and unverified registrations are ineligible. Public responses protect account privacy. Reset invalidates the old password and all sessions without changing status.
- [ ] Atomic refresh rotation revokes the affected family on replay. Logout revokes the current session. Suspension immediately ends all inventory access. The first Admin seed remains idempotent.
- [ ] A Staff invitation is stored separately from User records, works once for 72 hours, and creates active Staff after password setup. Replacement and the three-per-hour delivery limit prevent reuse and abuse.
- [ ] Identity and access state changes write append-only sanitized AuditEvents. Temporary mail failure leaves the committed state intact and creates a retryable delivery job without duplicating the state transition.

### 14.2 Product, supplier and category management

- [ ] Admin can add/edit products with unique SKU, valid prices, required title/category, optional description, and supplier multi-select.
- [ ] Staff can edit allowed Product fields and Adjust Stock but cannot archive or restore, or view/change cost price.
- [ ] Product text entered in Persian or English displays unchanged in both UI languages.
- [ ] Supplier listing and editing work, with many-to-many product associations.
- [ ] Receive can store an optional Supplier and the associated StockMovement preserves its reference and readable snapshot.
- [ ] Deleting a category shows a warning and soft-deletes category plus associated products, preserving all past movements.
- [ ] Archive with positive stock preserves quantity and history; only Admin can restore.

### 14.3 Inventory and movements

- [ ] Quick plus/minus changes exactly 1, creates a movement attributed to the User and displays a Toast.
- [ ] Receive/Ship amount defaults to 1 and has an optional note; no negative stock is possible.
- [ ] Adjustment allows **both Admin and Staff**, takes a *target final quantity*, and accepts an optional note.
- [ ] Every movement includes `user` ref, actor snapshot, signed `change`, `previousQuantity`, `onHand`, `reason`, and timestamp.
- [ ] Stock Movements table displays Product / Change / On Hand / By / Note / Reason / Date and is read-only.
- [ ] Concurrent shipments cannot oversell, lose changes, or create a movement without the matching product change.
- [ ] An actor snapshot lacking email displays its recorded Telegram username or stable User identifier. Historical attribution remains readable.

### 14.4 Interface

- [ ] Dashboard has operational stock KPIs and alerts, but no financial/profit KPIs.
- [ ] Product search covers title, SKU, description; status/category filters, sorting, and pagination are server-side.
- [ ] English default and Persian RTL switch translates all interface copy and correctly mirrors layout.
- [ ] Light/Dark and desktop/tablet/mobile experiences are usable and accessible.

### 14.5 Automated testing priorities [ASSUMPTION implementation]

Unit tests: status transitions, stock status, SKU uniqueness rules, allowed edit fields, amount validation, adjustment delta, login method selection, supplier validation. Integration tests: MongoDB transaction rollback, concurrent `ship`, category soft-delete, Staff cost-price redaction, session rotation/reuse, suspension revocation, OTP replay/expiration/bot authenticity. End-to-end tests: email and Telegram signup/login, Admin approval, product/stock actions, search, suppliers, and Persian RTL.

## 15. Suggested Implementation Milestones

1. **Repository and foundation** — project structure, typed API contracts, database, i18n shell, theme and layout.
2. **Identity and access** — User + status model, Admin seed, Email/Password, QR + Telegram Bot OTP, JWT cookie sessions, rotation, linking, recovery, approval.
3. **Catalog and suppliers** — Category/Product/Supplier schema + indexes, CRUD, staff field-level editing, soft-delete and archive.
4. **Inventory engine** — atomic Receive/Ship/Adjustment, quick actions, immutable movements, `user` reference and snapshots.
5. **Screens** — Dashboard, Products, Categories, Stock Movements, Archived, Suppliers, Users, Profile/Security, all bilingual.
6. **Security + QA + release** — concurrency, OTP adversarial tests, CSRF, refresh rotation/replay, mobile/RTL accessibility, deployment and monitoring.

## 16. Open Assumptions for Technical Sign-off

Resolve the remaining assumptions for each affected task. The Phase 1 registration, recovery, OTP and session requirements are confirmed in §§3–5. The stack is recorded in §2.

- **A2:** Staff permissions for category and supplier mutations remain open.
- **A7:** Use integer cents for product prices, retain global SKU uniqueness even after soft delete, canonicalize SKU.
- **A8:** Product may only Receive from a supplier associated with that Product; no-op adjustment creates no movement.
- **A9:** Suppliers soft-delete; historical references preserved. Category deletion with potentially large linked catalogs may require a controlled transactional batch strategy.
- **A10:** AuditEvent collection for non-stock changes, backup/retention period, and retention of historical personal/contact data.
- **A11:** Exact session and error response contract, frontend pagination behavior, and mobile breakpoint design.
- **A12:** Initial quantity 0 does not create a StockMovement; positive opening stock does.
- **A13:** Staff cannot manage categories or suppliers, but can view/select them as authorized; permissions may be revised explicitly.
- **A14:** Decide retention periods and later-phase audit coverage for catalog lifecycle events.

## 17. Definition of Ready / Decision Summary

**Decisions confirmed across all discovery rounds:** single warehouse; Admin/Staff; Staff can edit products and adjust stock but cannot archive; Staff cannot view cost price; Product includes required unique SKU, cost price and sale price, optional description and multiple suppliers; stock status threshold 5; every change audited with explicit User reference; quick ±1 actions; optional notes including Adjustment; supplier optional on Receive; soft-delete category and products; archive with positive stock and Admin restore; public Staff registration by email or Telegram with a unique email and password in both flows; email verification before Admin review; four user states; password or linked Telegram sign-in; email password recovery; 15-minute access JWT and 7-day rotating refresh JWT in secure HttpOnly cookies; first Admin seeded; UI bilingual with English default and Persian RTL, while catalog data stays in the language actually entered by the user; responsive Light/Dark UI; no detailed financial Dashboard calculations.

The implementation backlog records dependencies and vertical slices for these decisions. [Task tracker](../TASKS.md)
