# Inventory Management System — Product Requirements Document (PRD)

**Version:** 2.0 — consolidated discovery draft  
**Date:** 2026-11-28  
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
6. Permit independent Email/Password and Telegram QR + OTP authentication, with optional linking of both methods to one account.
7. Require administrative approval of public registration requests.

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

**[ASSUMPTION]** TypeScript end-to-end, Vite, React Router, Zod for validation, Mongoose for database models, and a maintained i18n solution (e.g., react-i18next) will be used. Suggested organization: `client/`, `server/`, `docs/` in the existing GitHub repository; do not assume code exists in that repository.

**[ASSUMPTION]** Use a same-origin production deployment (reverse proxy exposing the API under `/api/v1`) to simplify secure cookie and CSRF handling. Use MongoDB replica-set-capable infrastructure for multi-document transactions.

## 3. Actors, Roles, and Account Lifecycle

### 3.1 User roles [CONFIRMED]

`ADMIN` and `STAFF`; public applicants have no application permissions until `active`.

| Capability | Admin | Staff |
|---|:---:|:---:|
| View Dashboard and nonfinancial inventory | Yes | Yes |
| View Products, Categories and Stock History | Yes | Yes |
| Add product | Yes | **[ASSUMPTION] No** |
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
| Create Staff accounts / manage Staff password resets | Yes | No |

**Important:** Roles must be enforced on the server with endpoint- and field-level authorization, not just through hidden UI actions. In particular, `costPrice` must be **omitted entirely** from Staff responses (including nested product objects, error messages, exports, and aggregates). Staff PATCH requests containing unauthorized fields must be rejected.

### 3.2 Registration/account states [CONFIRMED]

`pending`, `active`, `rejected`, `suspended`.

- **pending:** public registration submitted; may not use application functionality.
- **active:** approved by Admin; may authenticate and use role-authorized functionality.
- **rejected:** Admin declined registration; may not access the application.
- **suspended:** Admin disabled an existing approved account; all sessions must be revoked.

**[ASSUMPTION]** A new public applicant always receives role `STAFF`. Admin grants/changes any elevated permissions separately; self-registration cannot select an elevated role. A rejected applicant cannot self-reactivate. Admin may restore a suspended account to `active`.

### 3.3 Provisioning first Admin [CONFIRMED]

Create the first Admin via a secure server-side setup/seed command, **not** on the first public registration. Setup must be idempotent and protected from repeated privilege creation. **[ASSUMPTION]** Prevent suspension of the last active Admin.

## 4. Two Independent Registration and Login Methods

### 4.1 Email + Password [CONFIRMED]

**Sign up:** Applicant supplies name, email, password and confirmation; backend validates and creates a `pending` account. Admin approves/rejects it. **[ASSUMPTION]** Verify email ownership using a one-time email verification link before approval or at least before first password-based login; an entered email address alone is not proof of ownership.

**Sign in:** Active user submits email and password. Server verifies a secure password hash and account status, then creates a session and sets both token cookies. `pending`, `rejected`, and `suspended` accounts must not receive an application session.

### 4.2 Telegram QR + OTP [CONFIRMED]

**Sign up:** Applicant selects Telegram registration with **no email requirement**. Website displays a short-lived, single-use QR code and a clickable Telegram deep link. User opens the official bot and completes the bot flow. Backend associates the browser's pending challenge with the authenticated Telegram `from.id` supplied by the Telegram Bot API; the trusted **Telegram Bot service generates and sends** an OTP and securely stores only its hash in the shared verification store. User enters OTP on the original website challenge. On success, create a `pending` account with a Telegram identity and name from the Telegram profile. Admin must approve it before login.

**Sign in:** Existing Telegram-linked account selects Telegram login. Website displays QR/deep link for a fresh single-use browser-bound challenge. User opens bot; the trusted bot handler receives an authenticated Telegram update, **generates and sends** a fresh OTP, and stores the hash in the shared challenge record. User types OTP into the original website challenge. Backend validates the OTP, challenge binding, Telegram mapping, expiry/attempts, and `active` status before issuing session cookies.

**Clarification:** A Telegram bot update proves control of a particular Telegram account; it does **not** prove legal identity or ownership of an unrelated email address. QR scanning or pressing Start alone must never issue tokens.

### 4.3 Optional linking of both methods [CONFIRMED]

- A user can remain email-only or Telegram-only.
- From an authenticated Profile/Settings screen, a user can link a verified Telegram identity to an email/password account.
- A Telegram-only user may add email/password credentials after proving ownership of the email. **[ASSUMPTION]** This is included in MVP under Profile/Security.
- Linking never creates a second account; a Telegram ID and verified email may be associated with only **one** User each.
- If an identity is already linked elsewhere, reject linking; **do not merge accounts automatically**.
- **[ASSUMPTION]** Require recent re-authentication (password or Telegram challenge) before adding/removing login methods; prohibit removal of the sole usable authentication method.

### 4.4 Password recovery [CONFIRMED]

- Email/password account: secure, expiring email reset link.
- If Telegram is linked, a Telegram OTP reset path is also available.
- Telegram-only account has no password to recover until it adds email/password credentials.
- Admin may initiate a Staff password reset as agreed in v1; **[ASSUMPTION]** Admin issues a time-limited reset invitation rather than learning or setting a plaintext password.
- Password reset invalidates existing sessions. Response text must not leak whether an email/identity exists.

### 4.5 OTP and Telegram integration controls [ASSUMPTION — security defaults]

- Generate OTP securely **inside the trusted server-side Telegram Bot service/handler** (as requested); persist only its hash in the same trusted challenge store used by Express. The bot must not independently authorize application login or mint session cookies.
- OTP: 6 digits, expires in **5 minutes**, single use; maximum **5 verification attempts** per challenge.
- Persist only hashed OTPs, challenge metadata, `purpose` (`signup`, `login`, `link`, `password_reset`) and expiry; never log the OTP.
- Limit OTP generation and resends by account, Telegram ID, browser challenge and IP. A resend invalidates the prior code.
- Use cryptographically random deep-link tokens; do not embed user credentials, JWTs, or raw OTPs in the QR.
- Bind challenge to initiating browser using a separate secure nonce/cookie and enforce purpose, expiration, one-time redemption, and anti-replay checks.
- Validate Telegram webhook authenticity using the bot secret header plus a protected HTTPS endpoint and allow only trusted backend-to-bot communication.
- Handle expired or abandoned QR challenges and Telegram bot blocking. Do not reveal existing user identity to a scanner before successful verification.
- **[ASSUMPTION]** Use an app-specific Telegram bot; any reuse of an existing bot must be explicitly authorized and its integration boundaries reviewed.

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
| Password reset | Revoke previous sessions [ASSUMPTION] |

**[ASSUMPTION] Cookie policy:** `SameSite=Lax` for same-site deployment; host-only cookies; access cookie scoped appropriately for API use; refresh cookie scoped to auth endpoints where possible; no cookie `Domain` unless deployment requires it. `__Host-` or `__Secure-` cookie naming prefixes may be used only with compatible `Path` / `Secure` settings. `Secure` cookie requirements apply to production HTTPS; local development configuration may differ explicitly.

**[ASSUMPTION] Session model:** Store session ID, user reference, hashed current refresh-token identifier, expiry, last-used timestamp, revocation metadata and token family. Detect refresh-token replay and revoke the affected family. Refresh/logout require server-side checks. Authorize every protected request against active account status and session revocation (or a strictly equivalent strategy), rather than relying on an unexpired access JWT alone. Add origin validation and robust CSRF protection for mutating cookie-authenticated requests, especially across origins. Restrict credentialed CORS to explicit allowlisted origins.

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
- `/login`, `/register`, `/registration-status`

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
- By uses the stored User reference, alongside historical actor name and any known email; for Telegram-only accounts without email, display Telegram username if available, otherwise a stable user identifier. **Never invent an email.**
- Reason: Receive, Ship, Adjustment, or Initial Stock. **Source** distinguishes a quick table action from a modal action (without turning quick actions into a different inventory reason).
- Filters: search, reason and date range; pagination and descending chronological default [ASSUMPTION].
- Movements cannot be edited or deleted. Corrections require a subsequent authorized Adjustment.
- Stock history Dialog on Product displays movements for that product, including the movement actor.

### 6.5 Archived [CONFIRMED]

Archived products disappear from active Products views and appear in Archived. Archiving a product with positive quantity is allowed. Quantity and movements are retained; stock operations are forbidden while archived. **Only Admin** can archive and restore. Products soft-deleted through Category deletion are not restorable from Archived UI.

### 6.6 Suppliers [CONFIRMED + ASSUMPTIONS]

Standalone Suppliers page **[ASSUMPTION: confirmed direction, detailed UX inferred]** with supplier list/cards, search, Add, Edit, and Soft Delete. Product may reference **multiple suppliers**, and one supplier may serve multiple products (**many-to-many**). Supplier selection on Receive is **optional**, and the chosen supplier reference is written to the StockMovement.

**[ASSUMPTION]** Deleting a supplier prevents new selection but does not invalidate historical product links or movement audits. Staff can view suppliers and select them on receipts; Admin manages supplier records.

### 6.7 Authentication, Profile, Admin Users [CONFIRMED + ASSUMPTIONS]

- Login has two distinct options: Email/Password; Telegram QR + OTP.
- Registration has two distinct options: Email/Password; Telegram QR + OTP. Neither requires the other.
- Pending status page explains that Admin approval is needed.
- Admin Users page lists registration state and role; Admin can approve, reject, suspend, reactivate, create Staff account, and trigger password reset.
- Profile/Security screen supports linking the other login method and viewing account status. **[ASSUMPTION]** Security-sensitive linking requires recent reauthentication.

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
  email?: string | null;                  // required for email/password accounts
  passwordHash?: string | null;           // absent for Telegram-only accounts
  telegramUserId?: string | null;         // from verified Telegram API update
  telegramUsername?: string | null;
  role: 'ADMIN' | 'STAFF';
  status: 'pending' | 'active' | 'rejected' | 'suspended';
  authMethods: Array<'password' | 'telegram'>; // derived or maintained consistently
  approvedBy?: ObjectId | null;
  approvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

Indexes: unique **partial** normalized email, unique **partial** Telegram user ID. Must support users without email and without passwordHash, but every approved user must have at least one usable login method. `approvedBy` references an Admin.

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
  createdAt: Date;
}
```

Record family/session revocations and ensure rotation is single-use. **[ASSUMPTION]** Create a TTL index for expired sessions in addition to explicit revocation logic; TTL cleanup must not replace authorization checks.

### 9.7 `TelegramVerification` [ASSUMPTION: implementation model needed for chosen QR + OTP flow]

```ts
interface TelegramVerification {
  _id: ObjectId;
  purpose: 'signup' | 'login' | 'link' | 'password_reset';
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

Protect against replay, browser-session swapping, forged bot updates, OTP guessing and registration enumeration. Use a TTL index.

### 9.8 `PasswordResetToken` [ASSUMPTION]

Time-limited, single-use reset token **hash** bound to user/purpose; no plaintext token in storage. Required for the confirmed email password-reset pathway.

### 9.9 Optional `AuditEvent` [ASSUMPTION, recommended]

Operational actions that do **not** change quantity (category soft-delete, account approval/suspension, product archive) should be independently audited without misrepresenting them as Stock Movements. Whether to include this collection in MVP is a technical planning decision; StockMovement remains mandatory for stock changes.

## 10. REST API Contract (Draft v2)

All application routes under `/api/v1`. JSON response envelope **[ASSUMPTION]**: `{ data, meta? }` on success; `{ error: { code, message, details? } }` on failure. Cookie-authenticated endpoints enforce origin/CSRF requirements, role checks, rate limits and field-level validation.

### 10.1 Registration, authentication and profile

| Method | Endpoint | Purpose | Notes |
|---|---|---|---|
| POST | `/auth/register/email` | Submit Email/Password registration | Creates pending Staff applicant |
| POST | `/auth/login/password` | Login by email/password | Active accounts only; Set-Cookie x2 |
| POST | `/auth/telegram/challenges` | Create signup/login/link/reset QR challenge | Purpose-specific and rate-limited |
| GET | `/auth/telegram/challenges/:id` | Read sanitized challenge state | Browser-bound; no user enumeration |
| POST | `/auth/telegram/verify-otp` | Verify Telegram OTP | Signup -> pending; login -> session cookies |
| POST | `/auth/refresh` | Refresh JWT session | Rotate refresh cookie atomically |
| POST | `/auth/logout` | Logout current session | Revoke refresh family/current session |
| GET | `/auth/me` | Current authenticated user | No password hash / sensitive token |
| POST | `/auth/password/forgot` | Request email reset link | Anti-enumeration response |
| POST | `/auth/password/reset` | Redeem email reset link | Invalidate sessions |
| POST | `/auth/telegram/password-reset` | Password reset using linked Telegram OTP | Challenge validation required |
| POST | `/profile/link-telegram` | Begin/complete account linking | Step-up authentication |
| POST | `/profile/add-email-password` | Add verified email/password to Telegram-only account | Avoid auto-merge |
| POST | `/auth/telegram/webhook` | Receive Telegram Bot API events | Protected webhook secret; publicly routed but verified |

**[ASSUMPTION]** Exact endpoint naming and separation into challenge-initiate / verify / consume operations can be refined during implementation, but no route may bypass the required OTP + active-account check.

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
| GET | `/users` | Filter by status/role; list pending applicants |
| POST | `/users` | Admin-provision Staff account/invitation |
| POST | `/users/:id/approve` | `pending` -> `active` |
| POST | `/users/:id/reject` | `pending` -> `rejected` |
| POST | `/users/:id/suspend` | `active` -> `suspended`; revoke all sessions |
| POST | `/users/:id/reactivate` | `suspended` -> `active` |
| POST | `/users/:id/reset-password` | Initiate safe reset for Staff |

**[ASSUMPTION]** Users route is Admin-only. Status transitions should be validated explicitly and denied if invalid (e.g., approve a suspended account using the wrong action). Include pagination and server-side filters.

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

1. Store password hashes with a current adaptive password hashing algorithm (e.g., Argon2id), not reversible encryption **[ASSUMPTION implementation choice]**.
2. Never return `passwordHash`, OTP hashes, raw JWTs in JSON, or private User status information to unauthorized clients.
3. Issue tokens using **Set-Cookie** with `HttpOnly` and production `Secure`, not a custom response header accessible to JavaScript.
4. Protect mutating cookie-authenticated requests against CSRF, and restrict CORS with credentials.
5. Validate authorization *and individual fields* on every endpoint. Staff attempts to send costPrice or archive operations fail.
6. Recheck `active` state and revocation for authenticated operations; suspension invalidates all sessions promptly.
7. Rotate refresh tokens and detect replay, including concurrent refresh attempts.
8. Enforce OTP expiry, attempt limits, challenge binding, one-time use, and webhook authenticity.
9. Public registration must not permit self-assignment of Admin role.
10. Use unique partial indexes for optional identities; reject attempts to link identifiers already in use.
11. Keep immutable inventory audit history despite soft deletions; adopt explicit backup and retention policy **[ASSUMPTION TBD]**.
12. Store secrets (JWT signing keys, Telegram Bot token, webhook secret, database credentials) only in protected environment/secret management; never commit to GitHub.

## 14. Acceptance Criteria and Test Plan

### 14.1 Authentication and registration

- [ ] A new user can request registration **with only** Email/Password; status is `pending` until approved.
- [ ] A new user can request registration **with only** Telegram QR + OTP; no email is required; status is `pending` until approved.
- [ ] The Admin can approve, reject, suspend, reactivate accounts; all non-active statuses are denied application access.
- [ ] Login by either method creates an authenticated session and sets exactly two relevant HttpOnly JWT cookies with correct production security flags.
- [ ] The Telegram QR challenge cannot be reused, transferred between browsers, or completed without the Telegram bot update **and** the correct OTP.
- [ ] Email-only users can later link Telegram; Telegram-only users can later add verified Email/Password credentials; no automatic account merges occur.
- [ ] A linked Telegram account can reset a password via OTP; email accounts can use email reset.
- [ ] Refresh rotates the token; replay of a used refresh token is detected and rejected.
- [ ] Logout and suspension revoke the appropriate session(s); a suspended user's existing access cookie no longer authorizes API actions.
- [ ] First Admin is seeded securely, with no first-registrant Admin shortcut.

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
- [ ] User without email (Telegram-only) appears in history without fake/missing required email content; fallback identifier is displayed.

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

These **are not user-confirmed requirements** and must be evaluated before implementation of the affected feature:

- **A1:** Use TypeScript, Vite, React Router, Zod, Mongoose and react-i18next.
- **A2:** Public registrations start as Staff; Admin-only creation of products, category CRUD, and Supplier CRUD; Staff may edit assigned Product fields but not create products.
- **A3:** Require email verification for email-based registration/linking; recovery via time-limited email token.
- **A4:** Password hashing choice (Argon2id), QR/OTP duration and attempt thresholds, and Telegram Bot ownership/configuration. The OTP generator must run in the trusted bot handler and share a secure challenge store with Express.
- **A5:** Cookie `SameSite`/Path and CSRF approach determined by final production domain architecture; same-origin deployment preferred.
- **A6:** Persist JWT session revocation and refresh-token family metadata; use browser-bound Telegram challenges.
- **A7:** Use integer cents for product prices, retain global SKU uniqueness even after soft delete, canonicalize SKU.
- **A8:** Product may only Receive from a supplier associated with that Product; no-op adjustment creates no movement.
- **A9:** Suppliers soft-delete; historical references preserved. Category deletion with potentially large linked catalogs may require a controlled transactional batch strategy.
- **A10:** AuditEvent collection for non-stock changes, backup/retention period, and retention of historical personal/contact data.
- **A11:** Exact session and error response contract, frontend pagination behavior, and mobile breakpoint design.
- **A12:** Initial quantity 0 does not create a StockMovement; positive opening stock does.
- **A13:** Staff cannot manage categories or suppliers, but can view/select them as authorized; permissions may be revised explicitly.
- **A14:** Keep creation and deletion of accounts/tokens in audit logs and prevent suspension of last active Admin.

## 17. Definition of Ready / Decision Summary

**Decisions confirmed across all discovery rounds:** single warehouse; Admin/Staff; Staff can edit products and adjust stock but cannot archive; Staff cannot view cost price; Product includes required unique SKU, cost price and sale price, optional description and multiple suppliers; stock status threshold 5; every change audited with explicit User reference; quick ±1 actions; optional notes including Adjustment; supplier optional on Receive; soft-delete category and products; archive with positive stock and Admin restore; public registration with Admin approval; four user states; two independent signup/login methods (email-password and Telegram QR+OTP); optional identity linking; password reset by email or linked Telegram OTP; 15-minute access JWT and 7-day rotating refresh JWT in secure HttpOnly cookies; first Admin seeded; UI bilingual with English default and Persian RTL, while catalog data stays in the language actually entered by the user; responsive Light/Dark UI; no detailed financial Dashboard calculations.

**Next step:** Resolve assumptions that affect security or data integrity, then convert this PRD into a phased implementation backlog and technical design. No code has been changed in the linked GitHub repository by creating this document.
