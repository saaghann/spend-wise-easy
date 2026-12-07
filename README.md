# SpendWise

SpendWise is a responsive personal-finance tracker for recording expenses and income, setting monthly budgets, reviewing reports, and exploring spending patterns. It includes account sign-in and an optional AI assistant that answers questions using a limited, server-calculated summary of the signed-in user's records.

## Problem

Everyday spending can be difficult to review when purchases, income, and monthly limits are kept in separate places. SpendWise brings those records into one private dashboard so users can see where their money went and compare it with income and budget.

## Objectives

- Make routine expense and income entry quick on mobile and desktop.
- Keep each account's financial records separate.
- Present useful summaries, reports, and trends without presenting them as financial advice.
- Keep AI assistance optional and based on the user's saved SpendWise data.

## Features

- **Dashboard:** current totals, net balance, budget status, and spending summaries.
- **Expense tracking:** add, edit, and delete expenses with date, category, payment method, and optional notes.
- **Income tracking:** add, edit, and delete income entries.
- **Monthly budgets:** a default budget plus per-month budget amounts.
- **Transactions:** search, filter by type/category/date, sort, edit, and delete expense records; income can be reviewed and managed from the income view.
- **Reports:** monthly income, expenses, net balance, category summaries, and trends.
- **Analytics:** selectable periods, daily/weekly/monthly spending trends, category shares, comparisons, patterns, budget performance, and unusual-spending indicators when enough history exists.
- **AI assistant:** monthly questions and summaries, simple forecasts, and unusual-spending explanations based on saved data. AI is not connected to bank accounts.
- **CSV export:** expense, income, and analytics exports, with spreadsheet-formula escaping for user-entered text.
- **Authentication:** email/password account creation and sign-in, email confirmation messaging, and password recovery.
- **Preferences:** currency, decimal display, default payment method, default budget, and dark mode.
- **Responsive interface:** mobile navigation and layouts for small and large screens.

## Technology stack

| Area | Implementation |
| --- | --- |
| UI | React 19, TypeScript |
| Application and routing | TanStack Start v1 and TanStack Router, file-based routes |
| Development/build tooling | Vite 8; Bun lockfile and scripts |
| Styling | Tailwind CSS 4 with CSS design tokens |
| Charts | Recharts |
| Icons | Lucide React |
| Data and authentication | Lovable Cloud managed PostgreSQL and Auth, accessed through the generated Cloud JavaScript client |
| AI | Lovable AI Gateway, called from an authenticated server function |
| Server deployment target | The shared Lovable Vite configuration uses Nitro with a Cloudflare Workers target; no separate Wrangler deployment file is included in this repository. |

## Application architecture

```text
Browser
  ├── TanStack file-based pages and React components
  ├── Cloud browser client ── authenticated database requests protected by RLS
  └── TanStack server functions
        ├── authentication middleware and caller-scoped database client
        ├── AI context calculation and AI Gateway request
        └── account deletion using a server-only administrative client

Lovable Cloud
  ├── Authentication
  └── PostgreSQL tables with row-level security
```

The application uses file routes in `src/routes/`. Private app pages live under the `_authenticated` layout. Ordinary expense, income, budget, and profile operations use the browser client and depend on database row-level security. App-internal server work uses TanStack `createServerFn` functions in `src/lib/*.functions.ts`; there are no standalone REST API routes or webhook endpoints in the current source tree.

## Database overview

The current application tables are:

| Table | Purpose |
| --- | --- |
| `profiles` | Per-account display and preference settings, including currency and default budget. |
| `expenses` | Expense amount, title, category, date, payment method, and optional notes. |
| `income` | Income amount, title, category, date, and optional notes. |
| `budgets` | Monthly budget amount, unique per account and month. |

The financial tables include an owner `user_id`. Row-level security policies limit authenticated reads, inserts, updates, and deletes to the signed-in owner. Profile policies scope access to the profile whose ID matches the signed-in user. The SQL migrations that define the current schema and policies are in `supabase/migrations/`.

## Authentication and security

- Authentication is handled by the configured Lovable Cloud Auth service through the generated JavaScript client; the application implements email/password sign-up, sign-in, confirmation messaging, and password recovery.
- Email/password availability, confirmation delivery, and allowed recovery redirect origins depend on the managed Auth configuration; these settings are not defined by source code alone.
- Private pages are gated by an authenticated layout. Server functions that access private data also verify the bearer session; route guards alone are not treated as the data-security boundary.
- Browser database access uses the publishable key and relies on row-level security for owner isolation. The service-role key is used only by the server-side account-deletion path and must never be exposed as a `VITE_` variable.
- The AI endpoint accepts bounded user messages, obtains financial records through the authenticated caller's RLS-scoped database client, and computes its context on the server. The AI context omits record IDs, notes, and personal transaction names; AI requests are sent with provider-side storage disabled. Chat history is held in page memory, not saved as an application conversation.
- CSV exports are generated from the signed-in user's already-loaded records. Text cells beginning with spreadsheet formula characters are escaped; numeric values remain numeric.
- Account deletion is an authenticated server operation for the caller's own account. It attempts to delete that account's financial rows and profile before deleting the Auth user, and only reports success after all steps succeed. Cleanup is sequential rather than transactional, so a later failure can leave earlier deletions completed while the operation reports failure.

These are implementation safeguards, not a security certification or guarantee. Review hosting, Auth redirect allowlists, access controls, dependency advisories, and operational policies before public release.

## AI functionality and configuration

The assistant uses the Lovable AI Gateway and the server-only `LOVABLE_API_KEY`. The server calculates aggregates from the authenticated user's saved expense, income, budget, and profile records. Only the selected month and user questions are accepted from the browser; client-supplied financial summaries and assistant-role messages are not accepted. If the AI key is not configured, AI features are unavailable while non-AI tracking and analytics remain usable.

## Setup

### Requirements

- Bun, recommended because the repository includes `bun.lock`.
- A configured Lovable Cloud backend with the migrations in `supabase/migrations/` applied.
- Server-side environment configuration for authenticated data access and account deletion.
- A Lovable AI Gateway key if the AI assistant is to be used.

### Install and configure

```sh
git clone <repository-url>
cd <repository-directory>
bun install
cp .env.example .env.local
```

Replace the placeholders in `.env.local` with the correct values for your development environment; the existing `*.local` ignore rule covers that file. The workspace-managed root `.env` remains tracked by platform policy; its reviewed revisions contain only public project configuration and publishable-key variables. Never add private credentials to that file. The `VITE_` variables are public browser configuration; all other credentials must remain server-side. The application cannot access a secret merely because it appears in `.env.example`.

For a Lovable Cloud deployment, use the platform's managed backend configuration for server-only values. Do not put an administrative key or AI key in browser variables, source code, screenshots, or Git history. Auth confirmation and password-recovery links also require the active app origin to be permitted by the configured Auth redirect settings. Use `.env.local` for local overrides.

### Run locally

```sh
bun run dev
```

The development server prints its local address. Common project commands are:

```sh
bun test       # run the available tests
bun run lint   # run ESLint
bun run build  # create the production build
```

## Environment variables

See [`.env.example`](.env.example) for placeholders only. The current code reads:

| Variable | Use | Exposure |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser client backend URL. | Public configuration. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser client publishable key. | Public by design; do not confuse it with a private key. |
| `SUPABASE_URL` | Server-side backend URL. | Server environment. |
| `SUPABASE_PUBLISHABLE_KEY` | Server-side authenticated client configuration. | Server environment. |
| `SUPABASE_SERVICE_ROLE_KEY` | Administrative client used only for account deletion. | Server-only secret. |
| `LOVABLE_API_KEY` | AI Gateway requests. | Server-only secret. |

`LOVABLE_CRON_SECRET` and `LOVABLE_CRON_SECRET_PREVIOUS` are referenced by a cron-auth helper, but no current route uses that helper; they are not required for the current app routes.

## Project structure

```text
.
├── public/                       Static files such as the favicon and robots.txt
├── src/
│   ├── components/                App-specific forms, layout, and shared UI
│   │   └── ui/                    Reusable interface primitives
│   ├── hooks/                     Shared React hooks
│   ├── integrations/supabase/     Generated database clients, auth middleware, and types
│   ├── lib/                       Data access, calculations, CSV, and server functions
│   ├── routes/                    File-based pages and the authenticated route group
│   ├── routeTree.gen.ts           Generated route manifest; do not edit manually
│   ├── router.tsx                 Router and query-client setup
│   ├── server.ts                  Server entry and error-response handling
│   ├── start.ts                   Start middleware registration
│   └── styles.css                 Tailwind imports and design tokens
├── supabase/
│   ├── config.toml                Generated backend project configuration
│   └── migrations/                Database schema and security policies
├── .env.example                   Safe environment-variable placeholders
├── package.json                  Dependencies and command scripts
└── vite.config.ts                Shared Vite/TanStack configuration
```

Important page groups include `src/routes/_authenticated/` for the dashboard, transactions, income, reports, analytics, assistant, add/edit forms, and settings. `src/routes/auth.tsx` and `src/routes/reset-password.tsx` are the public account pages. Generated integration files should be regenerated through the supported project tooling rather than edited by hand.

## Screenshots

Add portfolio screenshots here after capturing non-sensitive example data. Do not include real account names, email addresses, transaction notes, or financial records.

<!-- Screenshot placeholder: dashboard -->
<!-- Screenshot placeholder: transactions and filters -->
<!-- Screenshot placeholder: reports and analytics -->
<!-- Screenshot placeholder: mobile layout -->

## Future improvements

- Add broader automated tests for authenticated CRUD, RLS isolation, and password-recovery redirects.
- Add documented deployment steps for a chosen hosting environment and safe secret provisioning.
- Continue dependency maintenance and review backup, retention, and recovery procedures.
- Add optional import or recurring-item workflows only after their data and security requirements are defined.

## Disclaimer

SpendWise is a personal tracking and informational tool. Its calculations and AI-generated explanations may be incomplete or incorrect and are not financial, tax, legal, or investment advice. Confirm important figures independently and do not use the application as a substitute for professional advice.