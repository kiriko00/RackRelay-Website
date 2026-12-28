<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Crosslisting project instructions

These instructions apply to the entire repository. Keep the generated Next.js
rules above intact.

## Read before implementing

- Read the relevant documents in `docs/` before implementing or changing a
  feature:
  - `docs/PRODUCT_SPEC.md` for product behavior, terminology, and scope.
  - `docs/DESIGN_SYSTEM.md` for visual and interaction rules.
  - `docs/ARCHITECTURE.md` for domain boundaries and the intended future
    architecture.
  - `docs/ROADMAP.md` for the current implementation stage and deferred work.
- Treat those documents as the project source of truth. If a request conflicts
  with them, call out the conflict rather than silently inventing a new product
  direction.
- Read the relevant bundled Next.js guide named above before writing Next.js
  code. Do not assume conventions from an older Next.js version.

## Current product boundary

- Rackrelay is the public product name. Use `lib/brand.ts` for product-facing
  names and preserve existing repository, storage, database, and callback IDs.
- Read `docs/SELLER_WORKSPACE.md` for the current product boundary. Production
  supports local inventory and verified email signup. Keep preview cloud access off.
  Keep registration and marketplace access on separate server-side switches.
  Preserve email confirmation, recovery codes and Turnstile on production.

- Read `docs/PRODUCT_EXPERIENCE.md` for the current public/workspace/demo
  experience. `/` and `/privacy` are public; `/demo/**` redirects home in production and remains
  an isolated simulation only in portfolio mode; the protected dashboard is `/dashboard`. Never introduce
  Supabase or real provider requests into demo actions or preload real account
  pages from demo links. Keep manual declarations separate from protected API
  identities and explicitly label user confirmations versus provider results.
  Never apply the manual-workflow migration automatically.

- The current milestone includes Supabase email/password authentication,
  seller-owned inventory persistence, private photo storage, item details, and
  database-backed dashboard metrics. See `docs/BACKEND_SETUP.md` for migrations,
  deployment configuration, and outstanding verification.
- The lifecycle extension adds shared-form edits, archive/delete, manual sales,
  real Sales/Listings, connector contracts, and durable delisting requirements.
  Read `docs/INVENTORY_LIFECYCLE.md` before changing these workflows. Preserve
  revision checks, deletion fencing, and retryable photo-cleanup jobs. Never
  describe a listing as API-confirmed Delisted without genuine provider
  confirmation. Explicit user removal/absence declarations belong in the
  separate manual fields and must retain user-confirmed provenance.
- Do not add authentication, a database, Supabase, marketplace APIs, payments,
  or production backend infrastructure unless a task explicitly advances the
  roadmap to that stage.
- Preserve verified server-side identity checks, owner-scoped queries, and RLS.
  Never use a service-role client to work around ownership failures. Do not apply
  remote migrations or perform destructive remote operations without a request.
- Official connector code is implemented and access-gated. Read
  `docs/MARKETPLACE_INTEGRATIONS.md` before changing integrations. Credentials,
  approval, migration and live acceptance testing remain required. Preserve
  server-only token encryption/column grants, OAuth state/PKCE, operation fences
  and event deduplication. Internal Ready/asynchronous acceptance must never be
  described as confirmed Live or Delisted.
- Clearly distinguish mock/demo behavior from real, persisted, or integrated
  functionality in both the UI and implementation notes. Never imply that a
  simulated publish, sale, sync, or delist operation reached a marketplace.
- Read `docs/MARKETPLACE_ASSISTED_LISTING.md` before changing exports or assisted
  publishing. Use verified official templates and explicit seller eligibility;
  never guess columns, taxonomy IDs, URL parameters or import support. Keep
  private photos private, protect CSV cells against spreadsheet injection, and
  recheck ownership for every batch item. Downloads/opened links never establish
  external publication. Preserve API connectors and isolated demo behavior.
- Do not implement features outside the requested scope.

## Engineering rules

- Use TypeScript for application code and keep types explicit at important
  domain and component boundaries.
- Keep components reusable and reasonably scoped. Extract shared behavior when
  it has a real reuse case; do not create abstractions solely for abstraction's
  sake.
- Do not introduce a dependency without a concrete reason that the existing
  platform or dependencies cannot reasonably satisfy.
- Do not alter unrelated functionality, styling, configuration, or content.
- Preserve the separation between a master inventory item and its derived
  marketplace listings. Marketplace-specific overrides must not overwrite the
  master item.
- Keep marketplace validation and failures isolated: a problem with one
  marketplace must not block an otherwise-ready marketplace.

## Design rules

- Follow `docs/DESIGN_SYSTEM.md` instead of inventing a new visual language for
  each page.
- Favor a restrained, professional, information-dense SaaS interface with clear
  hierarchy and accessible interaction states.
- The desktop workflow is primary, but every implemented screen must remain
  usable at smaller responsive widths.
- Avoid gratuitous gradients, oversized marketing typography inside the app,
  excessive animation, decorative glass effects, and inconsistent radii or
  spacing.

## Integrations and security

- Prefer official, documented, and authorized marketplace APIs.
- Do not design or implement credential scraping, browser bots, or workflows
  that ask users for marketplace passwords outside an official authorization
  flow.
- Never expose, commit, log, or place secrets and API credentials in client-side
  code. Future tokens must be handled only by secure server-side infrastructure.

## Verification and handoff

- After meaningful code changes, run the checks appropriate to the change. The
  normal baseline is lint, TypeScript validation, and a production build.
- Report which checks were run and whether they passed. If a check could not be
  run, state why.
- Keep documentation aligned when a requested product decision changes a
  documented workflow, domain rule, architecture boundary, or roadmap stage.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
