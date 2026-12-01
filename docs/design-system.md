# Client design system

The client uses Tailwind CSS v4. Edit the theme in `client/src/styles.css`. The semantic utilities resolve to CSS custom properties at runtime. The shared ThemeSwitcher persists the selected theme and toggles `.dark` on the document root. A screen uses the same classes in both themes.

| Purpose | Utilities |
| --- | --- |
| Page and panels | `bg-background text-foreground`, `bg-card text-card-foreground shadow-card` |
| Supporting text and grouped controls | `text-muted-foreground`, `bg-muted` |
| Selected authentication method and completed password check | `bg-highlight text-highlight-foreground` |
| Main action | `bg-primary text-primary-foreground`, `hover:bg-primary-hover` |
| Navigation selection and hover | `bg-primary/10 text-primary` for the active authenticated item; `bg-accent text-accent-foreground` for neutral hover |
| Dividers, field edges, keyboard focus | `border-border`, `border-input`, `outline-ring` |
| Validation | `text-destructive`, `border-destructive` |

Use white and black page backgrounds with neutral surfaces, text and focus indicators. Use green for primary actions (including Create account and Sign in), the selected authentication method and completed password checks.

Use the shared Button, Card, Input and Label components for controls and surfaces. Add new color roles to both theme definitions before using them in features. Keep palette literals in the theme. Use 10 px corners for controls (`rounded-md`), 14 px for control groups (`rounded-lg`) and 18 px for panels (`rounded-xl`).

The document language selects the base font. English uses the system sans stack. Persian uses the five local Vazir v16.1.0 WOFF2 faces. Body text and fields use regular (400), labels and buttons use medium (500), and headings use bold (700). Reserve light (300) and thin (100) for large display text where legibility permits. Form controls inherit the document font, including LTR email fields on Persian pages. Use logical start/end spacing for directional layouts.


## Shared application shell and feature standards (T-006)

- Reuse the authenticated `ApplicationShell`, `AppSidebar`, `AppHeader`, `NavGroup`, `UserMenu`, `PageBreadcrumb`, `PageHeader`, `LanguageSwitcher` and `ThemeSwitcher`. Keep public auth routes in `PublicLayout`. One role-aware shell serves both Admin and Staff; client visibility is not an authorization boundary.
- Use logical spacing, `start`/`end` positioning, semantic color tokens and existing fonts. Desktop navigation is expanded by default, collapses to labeled icon links and remembers the preference locally. Mobile navigation opens as a modal with Escape, focus restoration and mirrored direction; the main content scrolls independently.
- Reuse the existing local shadcn controls and the `Skeleton` primitive (`bg-muted`, reduced-motion-safe pulse). Match skeleton geometry to the page, table cells/rows, cards or details being loaded; preserve previous data while changing query filters. Announce loading via accessible status text, not a blocking spinner. Provide localized error/retry and empty states.
- Feature forms use centered Dialog/AlertDialog, Sheet for read-only detail, React Hook Form + Zod, field-specific errors, pending submission protection, preserve input on failure and close on success. Prompt before discarding unsaved changes. Use Sonner for localized operation feedback. Add the needed shadcn primitives and lockfile entries in their feature slices.
- T-006A uses a local shadcn-style sidebar and native modal dialog adapter instead of the upstream shadcn Sidebar/Sheet because package registry access was unavailable. Existing Button/Card and semantic tokens are reused. The upstream component integration remains a verification/follow-up item, not an already-completed requirement.
