# Crosslisting

A resale inventory workspace for clothing, footwear, bags, jewelry and
accessories. Create a master product, tailor listings for each marketplace, and
keep sales and remaining removals in view.

## Run locally

```sh
npm ci
npm run dev
```

Open [the public page](http://localhost:3000/) or the
[interactive demo](http://localhost:3000/demo). The demo needs no account,
Supabase configuration or marketplace credentials. It stores fictional activity
in this browser only; Reset Demo restores its initial inventory.

The [real workspace](http://localhost:3000/dashboard) uses Supabase email/password
authentication, owner-scoped PostgreSQL records and private photo storage. Before
using it, follow [Backend setup](docs/BACKEND_SETUP.md) and review all migrations.
Required existing environment names are `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the deployment's
`NEXT_PUBLIC_SITE_URL` for authentication redirects. Never commit `.env.local`.
No new environment variables were introduced in this milestone.

After confirming the correct project is linked, review before applying:

```sh
npx supabase migration list --linked
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

The newest migration is `20261203180000_manual_assisted_workflows.sql`; its six
predecessors must be applied in order. No migrations are run automatically by
the app or tests. Do not repair history or blindly reapply SQL.

## Product experience

- Inventory search, filters, sorting, ordered private photos and revision-checked
  create/edit/archive/delete workflows.
- Master information with independent title/description/price overrides and
  marketplace-specific details.
- Manual preparation for eBay, Etsy, Depop, Vinted, Poshmark, Grailed and Facebook
  Marketplace: copy fields/full listing, download photos, save a publication URL,
  and confirm outstanding removals.
- Single-item and current-page bulk preparation for eBay, Depop and eligible
  Poshmark seller CSV templates, with private ordered photo exports. Read
  [Assisted listing](docs/MARKETPLACE_ASSISTED_LISTING.md) for access requirements,
  template mapping and the distinction between local validation and live import.
- Operational dashboard, listing health and real sales records. User-confirmed
  manual outcomes are labeled separately from provider-confirmed API outcomes.
- Optional first-item onboarding and a factual privacy/data notice.
- Interactive, isolated demo with simulated publishing, failure/retry, sales,
  automatic/manual removals, editing and reset.

Official API adapters are implemented and access-gated. They are **not claimed
live-verified**: developer approval, credentials, configuration and live acceptance
remain required. Missing API configuration never blocks manual preparation.
See [Marketplace integrations](docs/MARKETPLACE_INTEGRATIONS.md) for the existing
server-only keys and provider-specific setup. No scraper, password collection,
unofficial browser automation or simulated runtime fallback is used.

## Architecture

Next.js App Router / TypeScript / Tailwind provide public pages, the shared
responsive workspace and server routes. Supabase supplies authentication,
owner-RLS database persistence and private Storage. Master inventory items own
ordered photos, independent marketplace listings and sale records. Manual
declarations have separate fields from protected API references. Server-only
adapters handle authorized OAuth, encrypted credentials, publication fences,
signature-verified webhooks and deduplicated sale/delisting workflows. The demo
uses a separate pure reducer/localStorage store with no backend connection.

Read [Product experience and rollout](docs/PRODUCT_EXPERIENCE.md),
[Architecture](docs/ARCHITECTURE.md), [Design system](docs/DESIGN_SYSTEM.md),
[Inventory lifecycle](docs/INVENTORY_LIFECYCLE.md), and
[Security review](docs/MARKETPLACE_SECURITY_REVIEW.md). Photo credits are in
[the demo asset notes](public/demo/README.md).

## Checks

```sh
npm run lint
npx next typegen
npx tsc --noEmit --incremental false
npm test
npm run build -- --webpack
node scripts/check-browser-secrets.mjs
node scripts/test-application-routes.mjs http://localhost:3000
```

The last command needs a running local server. Optional isolated PostgreSQL tests
and the manual acceptance checklist are documented in
[Product experience](docs/PRODUCT_EXPERIENCE.md). No new application dependencies
were added. Real provider acceptance, deployed two-account isolation checks and
operator-specific privacy/terms information remain launch requirements.
