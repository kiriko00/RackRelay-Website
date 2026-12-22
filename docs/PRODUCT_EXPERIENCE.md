# Crosslisting product experience — December 2026 milestone

> Current release — [Seller workspace](SELLER_WORKSPACE.md) supersedes the historical rollout below. The home page handles real browser inventory. Existing cloud accounts can sign in. The seven migrations are applied. Public registration and automated posting remain disabled.

The December 14 visual redesign is documented in `VISUAL_REDESIGN.md` and
`DESIGN_SYSTEM.md`. It introduces an editorial fashion identity, compact shared
workspace controls and responsive inventory tables. It preserves the product,
authentication, persistence and marketplace boundaries documented here.

The December 11 assisted-transfer extension is documented in
`MARKETPLACE_ASSISTED_LISTING.md`: Inventory selection and single-item preparation
can populate official seller CSV templates for eBay, Depop and eligible Poshmark
accounts. File downloads leave statuses unchanged. No verified prefilled URLs or
live import certification is claimed; API/manual/demo provenance remains separate.

This is the current product boundary. Earlier mock-only or no-connector sections
in other documents describe historical stages. Nothing in this milestone
constitutes provider approval, live certification, or a remote deployment.

## What works

| Area | Implementation |
| --- | --- |
| Public product page | `/`, with an interface preview built from shared components and labeled fictional inventory |
| Account access | Existing Supabase email/password authentication; refreshed sign-in/up screens; protected `/dashboard` and all real workspace routes |
| Optional onboarding | `/onboarding`; browser-local, account-scoped suggested marketplaces; no account connection is implied |
| Dashboard | Counts from owner-scoped database queries, recent item updates, actual connection states, pending/failed removal tasks; no fabricated financial metrics |
| Inventory | Search title/brand/SKU, category/destination filters, sorting, paginated All/Draft/Sold/Archived views, photos and item details |
| Listing creation/editing | Shared six-step master-first form, optional/advanced groups, required asterisks/help, ordered photos, independent overrides, real draft saves and revision checks |
| Manual preparation | All seven existing destinations: prepared fields, individual/complete copy, ordered ZIP or individual photo downloads, official site links, user-confirmed publication URL |
| Sale/removal | Existing atomic sales and authorized delisting retained; durable manual removal/absence confirmations; listing and sales pages show outstanding work |
| Marketplace management | Manual availability plus access-gated official capabilities, connection and setup controls, operation/event history |
| Settings/privacy | Account/session controls, suggested destinations, factual `/privacy` notice and explicit launch-policy gaps |
| Interactive demo | `/demo`, browser-local fictional inventory, creation/editing, overrides, publishing, independent failure/retry, sales, automatic/manual removals and reset |

Supported destinations: eBay, Etsy, Depop, Vinted, Poshmark, Grailed and Facebook
Marketplace. Marketplace logos identify destinations; they do not imply a
partnership or endorsement. Photo provenance is in `public/demo/README.md`.

## Real versus manual versus simulated

- Real inventory, photos, sales and workspace metrics belong to the authenticated
  owner and use existing Supabase RLS, invoker RPCs and storage rules.
- A saved Ready record is internal preparation, never a published listing.
- `manual_listing_url`, `manual_published_at`, and `manual_removed_at` hold user
  declarations. Manual RPCs never set protected API identities or external state.
  A user may confirm that a prepared destination has no live listing after
  checking it. This is labeled user-confirmed absence, not provider removal.
- API-confirmed status requires a connected record and its actual external
  state. Existing authorization actors, owner gates, encryption/column grants,
  signature verification, operation fences and sale deduplication remain intact.
- Existing API-managed or uncertain listings must be reconciled through that
  workflow; manual publication cannot bypass their operation fence. Existing
  manual live listings are not automatically imported/adopted into API accounts.
- The demo uses `crosslisting-demo-v1` in localStorage and a pure state reducer.
  It does not create Supabase sessions, records or provider connections. The
  shared form receives an explicit local-save handler, which returns before any
  real save request. Demo photo downloads fetch only local assets/data URLs.
  Demo uploads remain local, with a 4 MB serialized workspace limit.

## Migration and setup

New migration: `supabase/migrations/20261222233859_manual_assisted_workflows.sql`.
Apply after the previous six version-controlled migrations, including the
integration and security hardening migrations. It adds three nullable manual
fields, backfills earlier manual confirmations, replaces the owner-scoped manual
publication RPC, adds an idempotent removal RPC, protects manual listing history
from direct deletion, and indexes pending removals. Existing RLS and provider
credential grants are not weakened. No remote migration was executed here.

After reviewing the SQL and checking that the correct project is linked:

```sh
npm ci
npx supabase migration list --linked
npx supabase db push --linked --dry-run
npx supabase db push --linked
npm run dev
```

Review the dry-run output; it may include previously unapplied migrations. Do not
repair migration history or reapply older SQL blindly. Configure the existing
Supabase Auth URLs/email delivery and private photo bucket as described in
`BACKEND_SETUP.md`. No new environment variables or npm dependencies are needed.
Official APIs retain all existing provider-specific requirements documented in
`MARKETPLACE_INTEGRATIONS.md`; manual preparation does not need those secrets.

Local URLs:

- Public landing: `http://localhost:3000/`
- Interactive demo: `http://localhost:3000/demo`
- Real workspace: `http://localhost:3000/dashboard`
- Optional onboarding: `http://localhost:3000/onboarding`
- Privacy notice: `http://localhost:3000/privacy`

## Verification

```sh
npm run lint
npx next typegen
npx tsc --noEmit --incremental false
npm test
npm run build -- --webpack
node scripts/check-browser-secrets.mjs
# With a local development server running:
node scripts/test-application-routes.mjs http://localhost:3000
```

The optional PostgreSQL regression scripts require PGlite installed outside the
app; it is not an application dependency. They never connect to Supabase:

```sh
node scripts/test-lifecycle-db.mjs /ABSOLUTE/TEMP/node_modules/@electric-sql/pglite/dist/index.js
node scripts/test-marketplace-db.mjs /ABSOLUTE/TEMP/node_modules/@electric-sql/pglite/dist/index.js
```

The first retains baseline lifecycle checks; the second upgrades populated
fixtures through all seven migrations and tests both API security and manual
workflows for every supported destination. Unit/server tests cover uploads,
ordering, cleanup, revision checks, overrides, OAuth, webhook verification,
credential gating, anonymous denial, demo retries/idempotence, URL allowlists,
safe photo downloads and ZIP structure. A local build is not live certification.

### Completed local QA — 2026-12-04

- ESLint and standalone TypeScript validation: passed with no warnings/errors.
  Unit tests: 70 passed. Isolated server security
  scenarios: nine passed, with network traffic disabled.
- Production Webpack build: passed. Public browser assets: 72 scanned with no
  server-secret names or nonsecret build canaries. Environment values were not
  printed or inspected; `.env.local` remains ignored and unchanged.
- Baseline four-migration lifecycle tests and populated seven-migration upgrade
  tests passed locally. Legacy manual confirmations backfilled correctly; all
  seven manual destinations, live-item edits, stale revisions, owner denial,
  repeat confirmations, sales, removal tasks and safe deletion were exercised.
- Local signed-out HTTP checks passed for public pages, protected redirects,
  anonymous inventory/marketplace requests and private photo-download denial.
- Browser checks used CSS widths 390, 768 and 1440: landing, shared workspace,
  mobile navigation, sign-in layout/protected redirect, search, category/sort,
  empty/loading states, shared creation/editing, file selection, keyboard photo
  ordering and independent marketplace price/description edits.
- Browser demo publishing produced independent success/failure and retry. Sale
  simulation produced automatic removal, a retryable provider failure and a
  manual task. Manual confirmation survived refresh; Reset Demo restored its
  seed state. The downloaded photo ZIP had valid CRCs and original image bytes
  in the reordered sequence. No browser console errors were observed.

Real authenticated browser persistence/private Storage and provider acceptance
were not tested against the remote project. They remain explicit post-migration
acceptance tasks, not implied by the local tests above.

## Remaining launch work

- Review/apply pending migrations and verify the actual deployed schema.
- Complete two-account authenticated acceptance after deployment: real private
  uploads/downloads, save/resume/edit, stale revisions, manual URLs, sale/removal,
  cleanup retry and ownership denial. Local SQL doubles do not replace this.
- Obtain required provider developer/partner access, configure server credentials
  and approved redirects/webhooks, and complete provider-specific live acceptance.
  Keep unknown provider outcomes fenced for reconciliation; never blindly retry
  a create with an unknown result.
- Supply operator identity/contact, actual host/subprocessors/locations, retention
  and backup/deletion policies, rights handling and applicable terms/jurisdictions
  before wider public launch. `/privacy` explicitly identifies these omissions.
- No background executor, account deletion/export, archive restoration, refunds,
  partial-quantity sales, payment system or adoption claims were added.
