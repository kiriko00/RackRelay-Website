# Crosslisting visual redesign

Kind: software for fashion resellers. The product is the working inventory, with
master items, individual marketplace listings and traceable manual/API outcomes.
Primary public actions: Get started and Explore demo.

## Direction and Taste Skill use

The installed design-taste-frontend skill was explicitly read and activated. Its
copy/fact-sheet, composition, type hierarchy, equal-edge, real-product-preview,
responsive and visual-inspection process informs this milestone. The user's
specific instructions override random design deals, mandatory shader effects,
loops, decorative moments, viewport-locked sections and static HTML export.
Those presets would add decoration, reduce operational density or replace the
existing Next.js application. The existing framework and security boundaries
remain authoritative. No skill source was edited.

Voice: precise editorial; product nouns, short functional instructions, no
invented adoption or performance claims. Demo records remain explicitly fictional.
No testimonials, pricing plans, new company facts or credentials were invented.

Composition: a full-width editorial introduction, a product-record photograph
beside prepared marketplace rows, a shared inventory table and sequential
workflow ledger, a marketplace directory, then a dark typographic close. These
sections have different jobs and use content-driven heights. The application
uses a persistent ink sidebar, a compact contextual header, ruled metric strips,
inventory tables, and an editor sheet with numbered step navigation.

## Design decisions

- Instrument Serif gives the wordmark and public headings the character of a
  fashion publication. DM Sans keeps forms, inventory and dense operational data
  readable. Both use next/font with self-hosted runtime files. Native monospace
  is reserved for SKUs; no third downloaded font is needed.
- Warm paper #f5f2ec, near-white #fffdfa, ink #2c2925, muted #6e655d and rules
  #d9d2c8 form the neutral system. Oxblood #793440 is the action/focus accent,
  chosen to sit alongside indigo denim and cognac leather. Success remains green,
  distinct from the brand; warnings/errors retain explicit labels.
- Controls use 2px corners, occasional containers 4px, product photographs square
  edges. Status labels use a small dot and text, without colored pill containers.
- Shared spacing follows 4/8/12/16/20/24/32/48/64px. Functional controls are 42px
  desktop, 44px for coarse pointers. Motion is limited to color feedback and is
  disabled under reduced-motion preferences.
- Inventory is a semantic table on desktop and stacked rows on mobile, keeping
  selection, item identity, marketplace provenance, status and price. Product
  thumbnails preserve consistent 4:5 framing; large detail images contain the
  original image rather than crop away useful inventory information.

## Verification procedure and privacy

Before-change screenshots of public landing and fictional demo dashboard were
saved at 1440, 1024, 768 and 390 CSS pixels. After-change captures use the same
sizes and additional demo/editor/routes. Screenshots contain fictional records
only; no real account was signed in or user data copied.

Reviewed skill screenshot tooling launches its own headless Chrome profile,
reads a local app URL and writes captures. It does not read .env files. All skill
commands run with an explicit minimal environment (PATH, TMPDIR and the temporary
Chrome path), with no inherited credentials. Chrome was installed outside the
repository in /tmp solely for local visual checks. No application dependency was
added. Skill checkers are advisory where their marketing-template assumptions
conflict with the user brief; no full preset-gate pass is implied.

Browser interactions exercise the actual isolated demo and shared editor.
Production build, lint, standalone types, the complete existing tests and security
checks supplement the screenshots. They do not establish live provider import
acceptance, authenticated remote persistence or a full manual screen-reader audit.

Photo assets are existing local Unsplash stand-ins from public/demo, credited in
public/demo/README.md. They illustrate fictional inventory, not real customers,
seller products, marketplace endorsement or designer authenticity.

## Local review — December 14, 2026

The actual demo was exercised in the browser: field-information popover and
Escape dismissal; local photo selection; keyboard and pointer photo reordering;
independent Depop price override, save and refresh; independent simulated publish
failure and retry; simulated sale and removal retry; manual removal confirmation surviving refresh;
mobile navigation and Escape;
and an inventory search with no results. Reset restored the fictional seed data.
No real account, remote database or marketplace was used for these actions.

The landing page, dashboard, inventory and shared editor were checked at 1440,
1024, 768 and 390 CSS pixels. DOM checks found one H1 per page, no unlabeled
form controls in the inventory/editor, no missing image alt attributes in the
landing/dashboard, and no horizontal page overflow at those sizes. Keyboard
focus was checked on account and search controls. The mobile navigation uses a
native modal dialog. Table headers stay available to assistive technology when
rows stack. These are targeted checks, not a full WCAG certification or a manual
screen-reader audit.

Contrast calculations for the shared tokens: brand text on surface 8.70:1,
muted text on application 5.10:1 and on subtle surface 4.79:1; control borders
3.33:1 against the application and 3.66:1 against the surface. Sidebar muted
text is 7.63:1. Dark navigation/footer focus rings use a light color; search has
an explicit focus-within outline. Controls retain separate labels and status
communication never depends on color alone. Photo-ordering targets were enlarged.

The public-copy checker completed with zero failures and zero warnings. Its
informational findings were reviewed: the single two-fragment headline is an
intentional editorial device, and “carefully stored” describes a fictional item,
not a business-quality claim. No full marketing-preset gate was claimed.

### Screenshots

The local artifact folder is named `crosslisting-redesign`; its `REVIEW.md`
indexes the before/after images. Before: landing and demo dashboard at all four
widths. After: those pages plus inventory/editor at all four widths; marketplace,
sales, settings, item detail and sign-in at desktop/mobile; expanded marketplace
review and photo-ordering interaction captures.

The reviewed skill shooter produces stitched PNGs. It intentionally hides fixed
controls after its first screen, which can make the persistent desktop sidebar
appear cut short in a long stitched image. This is a capture limitation, not the
running application. Comparable viewport JPEGs show the actual persistent sidebar.
A few rapid viewport captures were replaced after checking the saved image sizes.
The tablet public introduction was stacked after the rendered review revealed an
awkward vertical gap. Form label rows reserve consistent space for help controls
so neighboring inputs align. No viewport-height constraints or effects were added to
satisfy a screenshot preset.

### Checks and boundaries

- ESLint, standalone TypeScript validation and the production Webpack build passed.
- All 86 existing unit tests and 10 isolated server-security scenarios passed.
- Both isolated PostgreSQL suites passed: baseline lifecycle and populated upgrade
  through all seven migrations, including ownership/RLS, encrypted-column grants,
  OAuth state, duplicate events/sales, operation fences and manual outcomes.
  The temporary database ran outside Supabase; no remote migration was applied.
- Local production HTTP checks passed for public/demo access, protected workspace
  redirects, and anonymous API/private-photo denial.
- The built browser assets were scanned for server-secret identifiers and
  nonsecret test markers; none were found. This scan did not read actual secret
  values. `.env.local` remains ignored and unchanged.
- No application dependencies were added. Authentication handlers, domain/service
  code, APIs, migrations, Storage rules, provider connectors and demo reducer were
  not changed. Export/import validation and manual/API provenance remain intact.

Remote authenticated persistence/private Storage and live provider acceptance
remain untested in this milestone. Existing deployment/setup requirements still
apply. The demo Settings/Sales/Marketplaces screenshots use their intentionally
limited fictional views; protected pages inherit the same shared system, but
were not populated with real account data for screenshots. Grailed retains its
existing clearly named generic icon rather than an invented official logo.

## File manifest

The following files were added or changed for this visual milestone. Shared
styles also update Sales, Listings, item details and other existing workspace
pages without changing their data actions.

- Changed: `app/(workspace)/dashboard/page.tsx`
- Changed: `app/(workspace)/marketplaces/page.tsx`
- Changed: `app/(workspace)/settings/page.tsx`
- Added: `app/editorial.css`
- Changed: `app/globals.css`
- Added: `app/icon.svg`
- Changed: `app/layout.tsx`
- Changed: `app/page.tsx`
- Changed: `components/auth/auth-form.tsx`
- Changed: `components/brand.tsx`
- Changed: `components/dashboard/activity-feed.tsx`
- Changed: `components/dashboard/dashboard-stats.tsx`
- Changed: `components/dashboard/marketplace-summary.tsx`
- Changed: `components/dashboard/recent-inventory.tsx`
- Changed: `components/demo/demo-workspace.tsx`
- Changed: `components/inventory/inventory-list.tsx`
- Changed: `components/inventory/inventory-toolbar.tsx`
- Changed: `components/inventory/item-photo.tsx`
- Changed: `components/listing/field-info.tsx`
- Changed: `components/listing/form-fields.tsx`
- Changed: `components/listing/listing-workflow.tsx`
- Changed: `components/listing/marketplace-review.tsx`
- Changed: `components/listing/sortable-photos.tsx`
- Changed: `components/listing/step-navigation.tsx`
- Changed: `components/marketplace-identity.tsx`
- Changed: `components/marketplaces/assisted-export.tsx`
- Changed: `components/marketplaces/manual-listing.tsx`
- Changed: `components/page-header.tsx`
- Changed: `components/public/workspace-preview.tsx`
- Changed: `components/sidebar-navigation.tsx`
- Changed: `components/status-badge.tsx`
- Changed: `components/workspace-frame.tsx`
- Added: `components/workspace-header.tsx`
- Changed: `docs/DESIGN_SYSTEM.md`
- Changed: `docs/PRODUCT_EXPERIENCE.md`
- Added: `docs/VISUAL_REDESIGN.md`
- Added: `scripts/capture-design-review.mjs`
