# Inventory Management

The inventory management context controls access to a single warehouse and records the people authorized to operate it.

## Identity and Access

**User**:
A person represented in the system for registration, authentication, and authorization. A **User** has one **User Status**, one role, and one or more **Authentication Methods**.
_Avoid_: Account

**Applicant**:
A **User** awaiting activation after public registration. Activation requires a **Verified Email** and approval by an **Admin**.
_Avoid_: Pending account

**Review Queue**:
The set of email-verified **Applicants** awaiting an **Admin** decision.
_Avoid_: All pending users

**Authentication Method**:
A way for a **User** to sign in. Every applicant sets a password. Telegram is an optional additional method that a **User** can link during registration or later from their profile.
_Avoid_: Login type

**User Status**:
The access lifecycle state of a **User**, currently `pending`, `active`, `rejected`, or `suspended`.
_Avoid_: Account status

**Email Identity**:
The email address required for public registration, including for a **User** who signs in through Telegram. An **Email Identity** belongs to one **User** across every **User Status**.
_Avoid_: Account email

**Verified Email**:
An **Email Identity** whose owner proved control through the verification link.
_Avoid_: Confirmed account

**Suspended User**:
A **User** whose access an **Admin** has disabled. A **Suspended User** retains their identity and has no inventory access.
_Avoid_: Disabled account

**Admin**:
A **User** role with full authority over protected administrative operations.
_Avoid_: Administrator account

**Last Active Admin**:
The sole active **User** with the **Admin** role. This role must remain assigned while no other active **Admin** exists.
_Avoid_: Super admin

**Staff**:
The standard **User** role assigned to public applicants and limited to the confirmed operational permissions.
_Avoid_: Regular user

**Staff Invitation**:
A single-use authorization from an **Admin** for a named recipient to establish an active **Staff** identity through their email.
_Avoid_: Admin-created password
