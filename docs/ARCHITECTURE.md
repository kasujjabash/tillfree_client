# Tillfree web client: architecture and design

This document covers the frontend foundation and application shell: how the client is structured, how it talks to Django, how tenancy and permissions reach the UI, and the design system. It is the first deliverable for review. Industry modules are not built yet.

Screens for review are in [`docs/screens/`](screens/). They are listed in §10.

The backend design this client follows is in `../Tillfree server/docs/architecture/`, especially 03 (multi-tenancy), 05 (identity and access), 06 (localisation) and 08 (API conventions).

---

## 1. Shape of the client

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript strict | Routing, code splitting per route, one toolchain |
| Rendering | Workspace screens render in the browser | The access token lives in memory (ADR-0004), so the Next server never holds a credential or tenant data. Nothing clinical is ever cached or prerendered server-side |
| Server state | TanStack Query | Caching, retries, background refresh, cancellation. No Redux or Zustand |
| Local UI state | React state and context | The only shared client state is the workspace context (§4) |
| Styling | Tailwind CSS 4 + shadcn/ui (Radix) | Accessible primitives we own and can restyle |
| Forms | React Hook Form + Zod | One schema validates the input and types the form |
| Tables | TanStack Table, in server-driven mode | Sorting, filtering and pagination happen in Django |
| HTTP | `fetch` behind one client (`lib/api/client.ts`) | No Axios: native fetch covers cancellation, and the transport can be swapped for mocks |
| Charts | Recharts, wrapped in `components/charts/` | Every chart answers an operational question, has a legend, a hover tooltip and a screen-reader data table |

`cacheComponents` (Next 16's server caching) is switched off on purpose (see `next.config.ts`). There is no server-side data to cache, and tenant data must never land in a shared server cache.

## 2. Folder structure

```text
src/
├── app/                          Routes only: thin pages that render a feature screen
│   ├── sign-in/  sign-up/  forgot-password/  reset-password/  accept-invitation/    (public)
│   ├── select-organisation/      signed in, no tenant
│   ├── onboarding/               signed in, no tenant: organisation → environment → branches → modules → team → ready
│   ├── [organisationSlug]/       the workspace; the folder name is the URL parameter
│   │   ├── layout.tsx            RequireAuth → WorkspaceProvider → AppShell
│   │   ├── overview/  people/ …  one folder per screen
│   │   ├── [...rest]/            any other route: restricted, or 404
│   │   └── error.tsx             per-page error boundary (the shell stays usable)
│   └── error.tsx, not-found.tsx
├── assets/brand/                 logo files (white for navy surfaces, navy for light ones)
├── components/
│   ├── ui/                       shadcn primitives (owned code, restyled through tokens)
│   ├── layout/                   Page/PageHeader, CenteredLayout
│   ├── tables/                   DataTable + controls (search, facet filter, sort header, columns), PaginationBar
│   ├── charts/                   TrendChart, GroupedBarChart, DonutChart, Gauge + shared tooltip, legend, data table
│   ├── data-display/             Panel (card with "View all"), StatCard
│   ├── feedback/                 Empty, Error and Loading states, Spinner, StatusBadge
│   └── brand/                    Logo
├── features/                     One folder per domain: api.ts (requests + hooks), types.ts, components/
│   ├── shell/                    AppShell, sidebar, top bar, switchers, command menu
│   ├── authentication/  account/  organisations/ (the user's own list)  workspace/ (active one)
│   ├── onboarding/               new-organisation setup: draft state and current step (kept in the browser until the workspace exists), step screens, module catalogue
│   ├── administration/           branches, roles, modules, subscription, integrations, settings, audit log
│   ├── business/  healthcare/  records/ (shared list framework)
│   ├── overview/  finance/  reports/  documents/  memberships/  notifications/
├── config/                       env.ts (public config), navigation.ts (the route/module/permission registry)
├── lib/
│   ├── api/                      client.ts, errors.ts (RFC 9457), query-keys.ts
│   ├── auth/session.ts           in-memory access token, single-flight refresh
│   └── formatting/               money, numbers, dates, relative time (Intl)
├── hooks/                        use-debounced-value, use-pagination, use-mobile, use-reduced-motion
├── providers/                    QueryClient, Auth, Tooltip, Toaster
├── live/                         Translates between the screens and the server's API, live mode only (§5)
├── mocks/                        SAMPLE DATA ONLY, loaded only in mock mode (§6)
└── types/api.ts                  shared wire types
```

Rules:
- Pages in `app/` contain no logic; they render a feature screen.
- Components never call `fetch`. Requests live in `features/*/api.ts` and are exposed as hooks.
- A feature may import from `components/`, `lib/` and other features' public hooks. `components/` never imports from `features/`; UI that needs app data, such as the shell, is a feature.
- No route groups: folders in `app/` match the URL. Pages outside the workspace wrap themselves in `CenteredLayout`.
- Screens are named `features/<domain>/components/<name>-screen.tsx`.

## 3. Navigation registry

`src/config/navigation.ts` declares every destination once: label, path, icon, section, **module** (entitlement) and **permission**. The sidebar, the command menu, the breadcrumbs and the catch-all route all read from it.

- A destination shows only when the organisation has the module **and** the member holds the permission.
- **Workspace** (Overview, Finance, Reports, Documents) is shared by every industry. Finance shows profit and loss for any organisation.
- **Healthcare** lists only the standard modules of any facility: Patients, Appointments, Outpatients, Inpatients & wards, Laboratory, Medicines & Delivery, Imaging, Billing and Staff Scheduling. Nothing is specific to one facility; each is a module the facility enables.
- The sections are Workspace, Business, Healthcare, Platform and Administration (closed until opened). The Business and Healthcare sections appear only for organisations in that industry. An organisation can have both; the overview then shows tabs.
- Every registered destination now has a screen. A route the member can't use says why: "module not enabled" or "no access". An unknown route shows "Page not found".

### Module list screens (the records framework)

Most module pages are lists, and they all share one framework in `src/features/records/`:

- A module describes its page with a `RecordScreenConfig` (`features/records/types.ts`). The config sets the key figures, filters, quick tabs, columns, the "New" form fields, the detail panel and the mobile row.
- `RecordsScreen` renders the page. Search, filters, sorting and numbered pagination all happen on the server, and the active branch is sent as `?branch=`.
- `features/business/components/customers-screen.tsx` is the reference screen. Business modules live in `features/business/`, healthcare in `features/healthcare/`, and organisation pages in `features/administration/`.
- Pages that aren't lists have their own components: Reports, Roles, Modules, Subscription, Integrations, Settings, Profile and Sign-in & security.

**This is presentation, not security.** Hiding a link prevents confusion, not access. Django authorises every request (`authorize()`, RLS), and the client handles 403 and 404 responses gracefully.

## 4. Authentication, organisations and switching

**Session (follows ADR-0004).**
- The access token is held in a module variable: never in localStorage, sessionStorage or a readable cookie.
- The refresh token is an HttpOnly, SameSite=Strict cookie scoped to `/api/v1/auth/`. JavaScript never sees it.
- On load, `AuthProvider` calls `POST /auth/refresh/`. If that works, the user is signed in; otherwise they go to sign-in.
- A 401 on any request triggers one shared refresh, then the request is retried once. If the refresh fails, the session ends: the whole query cache is cleared and the user lands on `/sign-in?reason=session_expired&next=…`.
- `next` accepts only same-site relative paths, to prevent open redirects.
- **Same-origin requirement:** the Next.js rewrite proxies `/api/v1/*` to `DJANGO_API_ORIGIN`, so the SameSite=Strict cookie works without CORS.

**Organisation context (follows 03 and 05).**
- The active organisation is in the URL: `/{organisationSlug}/…`. There is no default organisation, even for single-organisation users, and two tabs can work in two organisations at once, as the backend design intends.
- `WorkspaceProvider` resolves the slug against `GET /me/memberships/` and then loads `GET /me/access/` (see §7).
- Every tenant request passes `organisationId` explicitly; the client sends it as `X-Organisation-ID`. No global "current org" variable feeds requests.

**Cache isolation on switch.**
- Every tenant query key starts with `["org", orgId, …]`.
- On entering an organisation, the provider removes every `["org", otherId, …]` entry, so one tenant's data can never render in another's workspace, even for a frame.
- User-level data (`["me", …]`) survives the switch.

**Branch context.**
- The branch switcher offers only the member's permitted branches, plus "All branches" when one of their roles is unscoped.
- The selection is remembered per organisation (an id in localStorage) and passed as `?branch=` to branch-aware endpoints.
- Formatting uses the branch timezone, falling back to the user's timezone, then the organisation's.

## 5. Django API integration

| Concern | Implementation |
|---|---|
| Base path | `/api/v1/`, same-origin through the Next rewrite |
| Headers | `Authorization`, `X-Organisation-ID`, `X-Request-ID` (generated per request), `Accept-Language`, and `Idempotency-Key` where needed |
| Errors | Every failure becomes an `ApiError` parsed from problem+json (`status`, `code`, `fieldErrors`, `requestId`). Screens show human copy via `describeError()` and display the request reference on error states |
| Validation errors | Field errors (`errors[].field`) are mapped onto form fields with `setError` (see the invite form) |
| Pagination | Lists people browse use page numbers (`?page=&page_size=`, response `count/next/previous/results`, DRF `PageNumberPagination`). `usePagination` holds the page and page size and returns to page 1 when search, filters or sort change. `PaginationBar` shows "Showing 26 to 46 of 46", numbered pages and rows per page. An `invalid_page` 404 sends the screen back to page 1 |
| Retries | Queries retry network errors and 5xx twice and never retry 4xx. Mutations never retry automatically; they use idempotency keys instead |
| Duplicate submissions | Submit buttons are disabled while pending, and the invite dialog uses one `Idempotency-Key` per open dialog |
| Cancellation | TanStack Query's `signal` is passed through to `fetch` |
| Money | `{amount: string, currency}` stays a string all the way to `Intl.NumberFormat` (which accepts decimal strings exactly). No float arithmetic and no conversion |

### Live mode and `src/live/`

The server's API and the screens were designed separately, so their paths and field names differ. In live mode `lib/api/client.ts` hands each request to `src/live/index.ts`, which finds a route for it, calls the server and returns the shape the screen expects.

- One file per area: account, organisation, people, healthcare, business, sales, stock and activity.
- A path without a route answers `not_available`, and the screen says "Not available yet". Connecting a screen means adding its route.
- `features/records/for-live.ts` removes columns, fields, filters and totals the server doesn't have, so nothing on screen is invented.
- Connected: sign-in and two-step verification, sign-up, email links, invitations, onboarding, people, roles, branches, settings, modules, audit log, notifications, patients with consent, appointments, customers, products, suppliers, sales, invoices and stock.
- The server keeps one record for a sale and an invoice, so both screens read `/invoices/`. A sale is saved first and then paid for the total the server worked out; the form's idempotency key is its `client_reference`, so a retry never sells twice. Stock levels are added up from the batches on hand (`src/live/stock.ts`).
- Custom roles: `features/administration/role-access.ts` turns "No access / View only / View & edit" for an area into the server's permission codes. People can only pass on permissions they hold; the server enforces it.
- Mobile money payments aren't connected: they need the organisation's MTN credentials on the server.
- Not connected, though the server has endpoints: purchase orders, reports, files and mobile money.
- The healthcare dashboard reads `/healthcare/overview/` (totals, never names; owners and clinical leads). Cards the server has no figures for stay off, and chosen modules that are not built say "Coming soon". The business dashboard reads `/reports/overview/`, where each block is null without its permission (`src/live/overview.ts`). Members with neither get `live-overview.tsx`.
- Second step for patient information: owners use the authenticator app (`mfa_required`, `TwoStepNeeded`); other staff enter a code sent by email once per browser every 30 days (`email_code_required`, `EmailCodeForm`). Registering a patient asks one consent question (`consent-tick.tsx`); the server supplies the standard wording.
- Patients (`features/healthcare/patients.ts`): the list, the register and edit form, and the profile have their own screens instead of the records framework. The list returns identity and contact details only. The server decides who can export and who can read clinical information, and the profile shows a "Restricted" note to everyone else. Nurses see only patients whose care team they are on.
- The register form saves a draft on the server as it is filled in, and clears it once the patient is saved. Nothing is kept in the browser. The consent tick and chosen files are not part of the draft.
- Files: `apiRequest` sends a `FormData` body as it is, and `file: true` returns a `Blob` (documents, the list export).
- The Laboratory, Medicines & Delivery and Billing tabs on a profile say "Not available yet", because the server doesn't link results, medicines or invoices to a patient.
- Temporary passwords (`features/memberships/components/temporary-password.tsx`): shown once to the person inviting. Signing in with one returns an invitation token instead of a session, and the app opens `/accept-invitation#token=…` so the person chooses their own password.
- Not on the server yet: expenses, tasks, home care, laboratory, medicines, clinical records, rota and healthcare billing.

## 6. Mock mode (sample data)

`NEXT_PUBLIC_API_MODE=mock` lets the client run without the server. It swaps the transport in `lib/api/client.ts` for `src/mocks/transport.ts`.

- It enforces the documented contract, so the real code paths run. It requires the bearer token, resolves `X-Organisation-ID` (404 for non-members), returns 403 for missing permissions, uses page-number pagination, and sends problem+json errors.
- It is loaded with a dynamic `import()`, so live builds contain no sample data.
- Nothing on screen marks the figures as sample data, so say so when sharing a mock deployment.
- A production build refuses mock mode unless `NEXT_PUBLIC_ALLOW_MOCK_IN_PRODUCTION=true` is set (for design-review deployments only).

Sample data covers three fictional organisations:

| Organisation | Industry | Country | Your role | What it demonstrates |
|---|---|---|---|---|
| Nile Valley Traders | Business | UGX, Uganda | Owner | All three branches visible |
| Kijani Medical Centre | Healthcare | UGX, Uganda | Facility manager | Restricted to one branch (Ntinda); no invite, settings or audit access; Imaging module not enabled; last month is a loss, to show the loss state |
| Lakeview Pharmacy | Business | Tanzania | — | A pending invitation |

## 7. API contracts the backend needs to add

The server docs don't yet define these. The client is written against the shapes in `src/types/api.ts` and `src/features/*/types.ts`:

1. **`GET /api/v1/me/access/`** (tenant). Returns the organisation, the membership's roles, effective permission codes, entitled module codes, permitted branches and `all_branches`. The UI needs this to shape navigation; it is the client-side mirror of `authorize()`'s inputs.
2. **`industries` on the organisation**, or a derivation rule from modules, to choose the overview experience.
3. **`GET /api/v1/overview/business/` and `/overview/healthcare/`** (`?branch=`). Aggregates for the overview screens. Patient names are returned only to members with `healthcare.patient.read`.
4. **`POST /memberships/{id}/suspend/` and `/reactivate/`**, and **`GET /roles/`** including each role's highest permission `sensitivity`, which the invite form uses to warn about sensitive and clinical grants.
5. **Notifications** with a `target` (a navigation id), and **no patient identifiers in clinical notification text**.
6. **Page-number pagination for browsable lists.** The server's default is `CursorPagination`, which has no total, so numbered pages can't be shown. Lists like memberships need a `PageNumberPagination` class (page size 25, max 100, `invalid_page` 404 past the end). Cursor pagination stays right for feeds and very large tables.
7. **`GET /api/v1/finance/summary/?period=&branch=`** (tenant, `finance.report.view`, module `platform.finance`). Profit and loss for `this_month`, `last_month`, `this_quarter` or `this_year` against the previous period of the same length: totals, gross profit, net result (negative = loss), receivables, payables, the last 12 months, and statement lines from the organisation's own chart of accounts. Shape in `features/finance/types.ts`.
8. **Healthcare overview** is the same for every kind of provider (home care, clinic, hospital). Each block is null when the organisation lacks the module or the member the permission (see `features/overview/types.ts`). It needs two more endpoints: `GET /healthcare/calendar/?month=&branch=` for the calendar, and `GET /navigation/counts/` for the sidebar badges.
9. **Overview chart data:** `sales_by_month`, `expenses_this_month`, `stock_alerts` (+ `stock_alerts_total`) on the business overview (see `features/overview/types.ts`).
11. **Module list endpoints.** Every module list follows one contract:
    - `GET {endpoint}?search=&ordering=&page=&page_size=&branch=&<filter>=…` returns `Paginated<T>`.
    - `GET {endpoint}summary/?branch=` returns the key figures, with money as `{amount, currency}`.
    - `POST {endpoint}` (with `Idempotency-Key`) returns `201` with the record, or a problem+json `validation_error` with field errors.
    - Each module's endpoint and wire type is at the top of its file in `features/business/components/`, `features/healthcare/components/` and `features/administration/`. The sample implementations in `src/mocks/records/` show the filters, sort fields and validation rules each one expects.
12. **Account and organisation endpoints:**
    - `POST /auth/password/reset/confirm/` with `{token, new_password}`; `400 token_invalid` when the link has expired.
    - `GET /invitations/preview/?token=` and `POST /invitations/accept/`, both public.
    - Organisation settings, modules, subscription and integrations, plus the profile, password change and sessions endpoints under `/me/`. See `src/mocks/platform-endpoints.ts` for the shapes.
12. **Sign-up and onboarding.** Designs are in `screenshots/`; colours and type come from `docs/design/foundations.pdf`.
    - `POST /auth/register/` exists. The client also sends `phone_e164`, and shows a field error with code `email_taken`. The live server answers 202 either way so that it never reveals who has an account; one side has to change.
    - The live server needs a confirmed email before `POST /organisations/`. When sign-in fails straight after sign-up, the client sends the person to sign-in with a "confirm your email" note.
    - `POST /organisations/` takes `name` and `country_code` today. The client also sends `organisation_type`, `size`, `contact_email`, `contact_phone`, `industries`, `modules`, `branches` (with departments) and `invitations`, and expects all of it to be created in one transaction (`features/onboarding/types.ts`).
    - New module codes: `healthcare.home_care`, `healthcare.bedside_care`, `healthcare.clinical_records`. They have no screens yet.
    - Not wired: Google sign-in, sign-in by phone number, `remember_me`, and uploading the organisation logo.
10. **Module and permission codes** (e.g. `healthcare.home_care`, `business.invoice.view`) must match the server's permission registry. The codes in `navigation.ts` are proposals.

## 8. Design system

**Direction.** The Tillfree Figma file and `docs/design/foundations.pdf`: a floating navy sidebar, a light blue canvas and borderless white cards with a soft shadow.
- The logo (`components/brand/logo.tsx`) appears in white in the sidebar, as the mark alone when it is collapsed, and in navy on auth pages and the loading screen.
- Action blue is the one working colour: buttons, links, focus and selection. The current page is a white pill in the sidebar.
- Yellow is only for counts, the organisation tile, the logo mark and one chart slot.
- Buttons, tabs, search, badges and navigation items are pills. Inputs have a 12px radius, cards 20px.
- Status colours appear as text plus a tint, always with a label.

**Tokens** (`src/app/globals.css`):

| Token | Value | Use |
|---|---|---|
| `--primary` / `--primary-bright` | #2667DC (5.2:1 with white) / #3880F7 | Buttons, links, focus / chart fills and gradients, never text |
| `--brand-yellow` | #F7CB2E, with navy text | Counts and the organisation tile |
| `--sidebar` | #1B3B78; hover #2551A3; active item white | Navigation |
| `--background` / `--surface` / `--subtle` | #F1F5FB / white / #F6F9FE | Canvas / cards / tiles inside a card |
| `--foreground` / `--muted-foreground` | #14213D / #64748B | Text / tertiary text, as in Figma. On the canvas use `--secondary-foreground` (#475569), because #64748B falls just under 4.5:1 there |
| `--success`, `--warning`, `--destructive` (+ `-subtle`) | Green, amber, red | Status text plus a tinted background |
| `--chart-1…5`, `--chart-other` | Blue, pale blue, yellow, sky, violet; grey | Series in fixed order. Pale blue and yellow are under 3:1 on white, so every chart has a legend with values and a data table |

**Type.** Plus Jakarta Sans for text and Poppins SemiBold for titles and key figures, with a 14px base. Use the utilities instead of ad-hoc sizes; a new one must also be added to `lib/utils.ts`, or class merging drops it:

| Utility | Size | Use |
|---|---|---|
| `text-figure` / `text-figure-sm` | 28px / 20px Poppins | Key figures |
| `text-card-title` | 15px Poppins | Card titles |
| `text-section-title` | 15px | Section headings |
| `text-body` | 14px | Body text |
| `text-label` | 13px | Labels |
| `text-meta` | 12px | Metadata |
| `text-overline` | 11px uppercase | Sidebar group labels |

Tables use tabular numbers.

**Density.** 32–40px controls; 52px table rows; a 72px top bar.

**Components.** The shadcn/ui primitives (button, input, select, dropdown, dialog, sheet, tabs, badge, tooltip, breadcrumb, table, pagination, popover, command, checkbox, alert dialog, field, toast) are restyled through tokens. On top of them sit the Tillfree pieces:
- `Page`, `PageHeader`, `SectionHeader`: the page structure is always title → description → primary action → toolbar → content
- `StatCard`: one key figure with a tinted icon and its context (trend vs a comparison, or a detail line), linking to where it is acted on
- `Panel`: the dashboard card, with an optional "View all" link and a footer ("Showing 5 of 37")
- Charts: `TrendChart` (this period against last year, one axis), `DonutChart` (part-to-whole, at most five parts plus Other), `GroupedBarChart` (measures side by side) and `Gauge` (one share). They share one look and pace, set in `chart-parts.tsx`: thick smooth lines over a soft wash, dashed guides, rounded gradient bars and rings that grow in. Hovering picks out a point, bar or part, and legend entries switch series off. Entry animations are skipped with reduced motion
- Icons: Lucide only, drawn with the same 1.5px line at every size (14, 16 or 20px). A tile is always `IconChip`: one shape, one colour, 32 or 40px. State is told by badges and text, not by the icon's colour
- `Ring`, `IconChip` and `PersonAvatar`: the dashboard's donut, tinted title icon and initials
- `Spinner`: the circular loading indicator, used on the loading screen, in buttons and in tables
- `DataTable` and its controls; `dense` narrows the cells for lists with many columns. `PillTabs` are the rounded tabs above a list or a profile
- `StatusBadge` and `StatusDot`: always text plus a dot, never colour alone
- `EmptyState` and `ErrorState`: one sentence, one action; errors show the request reference

**Accessibility (WCAG 2.2 AA intent).**
- A skip link, and visible focus on every control
- Labelled fields, with `aria-invalid` and `role="alert"` on errors
- `aria-sort` on sortable headers and `aria-current` in navigation
- Radix dialogs and menus provide focus trapping and keyboard support
- Status is never conveyed by colour alone
- Reduced motion is respected
- Everything is keyboard-reachable: ⌘K for search, ⌘B for the sidebar

**Responsive.**
- The sidebar starts as an icon rail from 768 to 1023px and becomes a sheet below 768px.
- Tables become stacked records on mobile.
- Stat cards stack to one column, dashboard panels stack, and preview tables drop secondary columns.
- The top bar drops the search field for an icon, and the help menu and sample-data label.

## 9. Healthcare and privacy in the UI

- Overviews show no clinical detail (diagnoses, notes or results). Patient names appear only when the API returns them, and a **"Hide patient names"** control covers shared or public screens.
- Patient data never goes into URLs, localStorage or notifications. A profile's address, and the QR code that opens it, hold only the record's internal id; the name in the breadcrumb is set by the screen (`features/shell/breadcrumb-detail.ts`). The only values in browser storage are the last organisation slug, branch ids per organisation, and the sidebar state.
- Granting a clinical role shows a warning that the grant is audited and owners are notified (matching 05 §6).
- Healthcare screens beyond the overview wait for the clinical sign-off the backend roadmap requires (10 §1, Phase 5).

## 10. Screens in this round

| # | Screen | Shows |
|---|---|---|
| 01 | Sign in | Name as type, sample-data hint |
| 02 | Choose an organisation | Memberships, roles, pending invitation |
| 03 | Loading | Product name with the circular indicator |
| 04 | Business overview | Stat cards, sales trend, expenses donut, needs attention, recent sales and stock alerts (5 rows each, View all) |
| 05 | Chart tooltip | Hovering a month compares it with last year |
| 06 | New menu | The orange create action, limited to what the member can use |
| 07 | Healthcare overview | The Figma dashboard: key figures, patient overview, calendar, services, professionals, appointments, lab, deliveries, billing, events and metrics |
| 12 | Finance | Income, expenses, net profit and margin; 12-month chart; where the money went; profit and loss statement; balances |
| 13 | Finance, a loss | The same page when expenses exceed income |
| 08–09 | People | Table, filters, numbered pagination and rows per page |
| 10–11 | Mobile | Overview and stacked people list |

Screens 05, 06 and 08–13 predate the Figma restyle. Home Care, Bedside Care, Clinical Records and QR Codes are in the sidebar but open a "Not built yet" page. Every other destination has a screen:
- **Business:** Customers, Sales, Invoicing, Products & services, Inventory, Suppliers, Procurement and Expenses.
- **Healthcare:** Patients, Appointments, Outpatients, Inpatients & wards, Laboratory, Pharmacy, Imaging, Patient billing and Staff rota.
- **Workspace:** Overview, My Tasks and Notifications.
- **Platform:** Reports, with a view for each report, Finance, Staff & Teams, Branches & Departments and Documents.
- **Administration:** Roles & permissions, Modules, Subscription, Integrations, Audit log and Settings.
- **Account:** Profile, and Sign-in & security.
- **Sign-in pages:** "Choose a new password" from the reset email, and "Accept an invitation".

In sample-data mode, try `/reset-password?token=demo` (or `token=expired`) and `/accept-invitation?token=demo` (or `token=existing`).

## 11. Not done yet, and next steps

1. **URL-synced table state.** Search, filters and sort on People are local state today; they should move to the query string so views can be shared.
2. **Remaining auth screens:** email verification and the two-step verification code prompt at sign-in. Both depend on Phase 2 endpoints.
8. **Records framework next steps:**
   - pickers that load their options from an endpoint (customer, supplier, product, patient), instead of typed names;
   - forms with several line items (sales, purchase orders, prescriptions);
   - editing a record from its detail panel.
3. **Organisation onboarding (create organisation)** with a country → currency, timezone and locale cascade from reference data.
4. **Tests.** Vitest and Testing Library for `lib/` (formatting, client error and refresh paths, pagination), and Playwright for the auth → switch → isolation flow. The review screenshots came from a throwaway headless-Chrome script, which should be replaced by a proper e2e suite.
5. **Translations.** Strings are English-only and inline. An i18n layer (e.g. `next-intl`) should come in before a second language. Formatting is already locale-driven.
6. **A dark theme.** The tokens exist, but no toggle ships yet.
7. **Then Phase 4 (core platform screens), followed by Phase 5,** starting with the healthcare pilot workflows once they have been validated with clinicians.
