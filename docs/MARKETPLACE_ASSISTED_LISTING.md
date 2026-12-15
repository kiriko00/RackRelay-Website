# Marketplace-assisted listing

For the latest signed-out destination checks, reusable column mappings, and the eligible-account upload procedure, see [public launch and marketplace acceptance](PUBLIC_LAUNCH.md#marketplace-acceptance).

Research and local implementation: **2026-12-11**. These findings describe the
official documentation accessible during this review, not provider certification.
No seller login, live import/publication, provider API operation, environment-value
inspection, or remote migration was performed.

## Findings and capability decisions

No documented third-party URL/deep-link contract accepting arbitrary product
fields was found for any of the seven destinations. No **Open prepared listing**
action is implemented. Seller-form/upload links contain no product parameters;
they open blank seller tools in a new tab and are labeled accordingly. A share
link, marketplace-internal template, copy-existing-listing tool, or API-created
draft is not evidence for third-party URL autofill.

| Marketplace | Verified preparation without developer credentials | Crosslisting behavior | Eligibility / limits |
| --- | --- | --- | --- |
| eBay | Seller Hub Reports CSV draft uploads | Populate seller-supplied draft template; download CSV and ordered photos separately | Seller Hub Reports access; USD template; taxonomy IDs supplied by seller |
| Depop | Selling Hub CSV batch import using its downloadable Google Sheet template | Populate exact seller-supplied columns; add photos/review/post in Depop | CSV tool must appear in the seller account; current schema is not published in the help article |
| Poshmark | Official Bulk Upload CSV; local-photo ZIP or Online Cloud drafts | Default to Draft with image columns blank; optional explicitly acknowledged computer-photo workflow | Posh Ambassadors/Brand Partners with Bulk Upload; correct template; USD |
| Etsy | Copy an existing listing; individual editor | Copy prepared fields and download ordered photos | Shop and eligible goods; no bulk creation CSV |
| Vinted | Individual seller listing workflow; separate restricted Pro API | Manual fields/photos, or existing authorized Pro connector | No ordinary-seller file-import contract verified; explicit EUR/GBP preparation remains separate |
| Grailed | Individual seller listing workflow | Manual fields/photos | Seller payment setup; authentication review may delay availability; no public import contract verified |
| Facebook Marketplace | Individual listing form; personal spreadsheet feature not verifiable in this review | Manual fields/photos; preserve existing gated partner connector | Official spreadsheet help redirected to login/block page; format and account/region access remain unverified |

“Not verified” is not a claim that a provider has no private/account-specific
tool. In particular Facebook's personal spreadsheet feature must not be confused
with Commerce Manager catalogs, ads, or partner APIs. No guessed Facebook format
is offered. A future implementation needs its accessible official instructions
and actual seller template before enabling this capability.

### eBay sources

[Seller Hub Reports](https://www.ebay.com/help/selling/ebay-tools/file-exchange?id=4096)
explains template retrieval and uploading. It explicitly permits blank photo
URLs in Create drafts, with images added later. Templates may be account/category
specific. [Draft field definitions](https://pages.ebay.com/sh/reports/help/create-listings-bulk/)
document Draft action, numeric category IDs, SKU, title, description, quantity and
price fields. Crosslisting requires the real template, preserves its metadata
headers and forces Draft. It never substitutes a master category for a provider
ID. [Uploadable feeds](https://pages.ebay.com/sh/reports/help/uploadable-file-feeds/)
also describe other actions; those live/relist/edit actions are outside this export.
API catalog prefill remains an authenticated API capability, not a seller URL.

### Depop sources

[Listing on web](https://depophelp.zendesk.com/hc/en-gb/articles/8608273715217-Listing-on-web)
documents downloading the Google Sheet from Selling Hub and importing via CSV.
It also describes draft editing, photo upload and explicit posting. Its article
does not provide a public column/type/category contract. Therefore there are no
guessed Depop column defaults: the seller downloads their official template,
saves the import sheet as CSV, explicitly maps its columns and checks required
values. App-created templates are an internal Depop feature, not Crosslisting
prefilled links. No automatic photo-file association is claimed for Depop CSVs.

### Poshmark sources

[Bulk Upload](https://support.poshmark.com/s/article/Bulk-Upload?language=en_US)
documents restricted access, two photo workflows and SKU-based image names.
The default uses Online Cloud with Draft and no image URLs; sellers replace its
placeholder with their photos later. Computer-photo mode uses SKU-CS for the
cover and SKU-1, SKU-2, etc. for ordered alternatives.

[Template instructions](https://support.poshmark.com/s/article/Bulk-Upload-Templates?language=en_US)
describe required columns, USD whole prices and SKU-based create/update behavior.
Crosslisting preserves both header rows and defaults availability to Draft.
Computer-photo export instead explicitly uses For Sale and warns it can publish
on upload. [ZIP instructions](https://support.poshmark.com/s/article/Zip-file-for-Bulk-Upload?language=en_US)
require a separate photos ZIP alongside CSV; JPEG/JPG/PNG are supported.
Some Salesforce article fetches failed directly; indexed official article text
and the official Selling topic exposed the instructions. Current account
templates and actual acceptance still require eligible seller access.

### Other official sources

- [Etsy bulk editing/copying](https://help.etsy.com/hc/en-us/articles/360000337307-Can-I-Create-or-Edit-Multiple-Listings-at-Once)
  explicitly rules out bulk creation uploads. Its downloadable listing CSV is an
  export, not proof of an import capability.
- [Vinted terms, selling an item](https://www.vinted.com/terms-and-conditions)
  describe seller-provided photos/descriptions. [Pro documentation](https://pro-docs.svc.vinted.com/)
  concerns restricted authorized API access, which remains separate.
- [Grailed selling guide](https://support.grailed.com/hc/en-us/articles/30282427510797-How-do-I-sell-an-item)
  describes the seller editor, payment setup and possible review.
- [Facebook spreadsheet help](https://www.facebook.com/help/1943158472539049)
  was inaccessible, so neither template fields nor regional eligibility were
  inferred. [Marketplace platform](https://developers.facebook.com/docs/marketplace/)
  and [partner item API](https://developers.facebook.com/docs/marketplace/partnerships/itemAPI/)
  establish a distinct gated integration, not a universal seller CSV contract.

## Using the implementation

1. Save a master item and select its intended marketplaces. Customize title,
   description and price in its existing marketplace review.
2. On the item page expand **Prepare listing · transfer fields & photos**. Use
   **Set up listing import** for the three verified providers, or copy fields,
   download ordered photos and **Open listing form** for manual preparation.
   Existing authorized API controls remain available independently.
3. For bulk preparation, check items in Inventory and choose **Prepare selected
   listings**. Selection is limited to the current page, 24 items per export.
   Change the destination to produce another provider's file from that selection.
4. Confirm seller access, obtain a fresh official template and save its import
   sheet as UTF-8 comma-separated CSV. XLSX/TSV are not guessed or parsed. Retain
   taxonomy/instruction tabs separately. Choose the column-header row; preceding
   rows are retained exactly as cell values. All original data/sample rows are
   discarded. Poshmark requires its two-header structure.
5. Map exact columns. Suggestions use only published eBay/Poshmark labels;
   Depop mappings start blank. Select **Verified marketplace category** or
   **Marketplace attribute / custom value** for taxonomy/condition/shipping
   values supplied from official instructions. Apply common values to the whole
   selection, then adjust individual items. No guessed taxonomy IDs or condition
   conversion is supplied. Mark all required columns; CSV loses spreadsheet
   color/validation metadata, so explicit seller review is mandatory.
6. Review each row, validation issues and fields left blank. Missing description,
   photo, shipping, policy or other information must still be completed where
   the selected official draft format permits it. Unmapped title/description/
   price fields are explicitly listed for manual transfer. Download only after
   validation passes. Server validation reloads current inventory independently.
7. Upload through the official seller tools. Review provider errors, existing
   drafts and possible SKU matches before retrying. Imported drafts and repeated
   file uploads cannot be deduplicated externally by Crosslisting. Poshmark may
   edit existing matching SKUs; sellers must check their closet first.
8. After actual publication, return to each item, save the official listing URL
   and explicitly confirm it is live. Existing user-confirmed provenance/RPCs
   handle this. File preparation creates no Live/Publishing state and never
   claims successful external draft creation.

## Architecture and security

- `lib/connectors/config.ts` re-exports the centralized assisted capability model.
  API readiness takes priority only when the signed-in connection is ready;
  file import requires seller eligibility and a mapped template. Otherwise the
  selected fallback is manual. Unavailable is distinct from setup-required.
  No undocumented prefilled-link builder exists.
- `lib/assisted/exports.ts` explicitly projects exportable product fields. It
  excludes acquisition cost, notes, account metadata, provider references,
  credentials, photo paths and signed URLs. Marketplace overrides are read
  without modifying the master item. This first export supports USD only;
  currency is never relabeled or converted automatically.
- `POST /api/inventory/export` checks same origin, bounds input, independently
  verifies Supabase claims and owner-scopes every selected item using the normal
  session/RLS client. A partially owned selection fails entirely. No service key,
  RPC mutation, provider request or new database table/migration is involved.
- Sold, archived, deletion-pending, live, API-managed and unresolved listings
  cannot be prepared as new imports. Fresh checks catch changes since page load;
  sellers must still review external availability at upload time. Downloading is
  a snapshot, not an inventory lock or marketplace duplicate guarantee.
- CSV uses CRLF records, quotes/doubles embedded quotes, supports multiline UTF-8
  and prefixes formula-like/control-prefixed cell values with an apostrophe.
  This safety prefix may appear literally in provider fields: inspect the preview
  and imported draft. Formula-like template headers are rejected rather than
  silently changing the schema. No raw template/sample rows are reused as data.
  CSV output is capped at 8 MB; input templates are limited to 512 KB, 150
  columns and 1,000 rows. Oversized repeated mappings are rejected before output.
- Photo ZIPs use owned canonical Storage paths, private downloads and no public
  bucket change. Maximum 12 photos/item, 24 items, 50 MB total and 10 MB/file.
  Filenames are SKU-based and ordered; Poshmark import mode rejects unsupported
  WebP originals. Draft-mode ZIPs are for manual extraction/upload, not a claimed
  supported image-import format. Poshmark's optional photos-only ZIP is separate
  from CSV. Safe filenames and duplicate checks prevent archive traversal/collision.
- All responses are private/no-store with nosniff. Existing encryption, OAuth,
  RLS, API operation fences, user confirmations, sales and delisting stay intact.
  Demo components do not import this authenticated export interface; no demo link
  preloads these account pages and no demo action calls the export endpoint.

## Verification and acceptance limits

Tests cover capability choice, CSV escaping/formula defense, exact published
field excerpts, independent overrides/prices, header preservation, rejected
taxonomy inputs, seller access, Poshmark drafts/acknowledgments/photo names,
unchanged statuses, ownership denial, path traversal, private downloads and ZIP
structure. eBay/Poshmark cases use documented field **excerpts**; they are not
downloaded account templates. Depop tests use clearly synthetic column names to
exercise explicit mapping, not a purported official schema.

Run `npm run lint`, `npx next typegen`, `npx tsc --noEmit --incremental false`,
`npm test`, `npm run build -- --webpack`, and the browser-secret scan. Never run
TypeScript concurrently with a build that regenerates `.next/types`.

**Local validation is not successful live import testing.** Before declaring
compatibility for a seller: obtain its real current template, check currency,
required columns/taxonomy, pilot a single compliant item, inspect provider error
reports and draft fields, attach photos, and deliberately publish only with the
seller's authorization. Repeat for bulk/duplicate SKU cases. Poshmark requires an
eligible account; Depop requires access to the CSV tool. Facebook's spreadsheet
capability requires primary-source/template verification before implementation.
Authenticated remote Storage/two-account acceptance and provider certification
remain pending; none is implied by local tests.

### Completed local checks — 2026-12-11

- ESLint: passed. Agent-tooling files under the pre-existing `.agents/` folder
  are excluded from application lint; those tooling files were not modified.
- Standalone TypeScript validation and production Webpack build: passed.
- 86 unit tests and ten isolated server-security scenarios passed. Network
  traffic was disabled in the security fixtures. Cross-owner/partial selections,
  fresh Sold state, traversal and oversized-photo denial were exercised.
- Both existing local database suites passed: baseline lifecycle and populated
  seven-migration upgrade/security/manual workflows. PGlite was installed in a
  disposable `/tmp` directory, outside application dependencies. No remote SQL.
- Signed-out production HTTP checks passed, including protected export-page
  redirect and anonymous export-endpoint denial. Browser inspection also showed
  the sign-in redirect and unchanged isolated demo inventory.
- 74 public production assets passed the secret-name/nonsecret-canary scanner.
  Environment values were not inspected; `.env.local` remains ignored.
- The authenticated export UI/private Storage and live marketplace imports were
  not exercised against real accounts. Full responsive authenticated acceptance
  and current seller-template import testing remain required. Existing demo logo
  image-ratio development warnings were observed and left outside this task.

## Files added and changed

Added:

- `lib/assisted/capabilities.ts`, `csv.ts`, `exports.ts`, `server.ts`,
  `exports.test.ts`.
- `components/marketplaces/assisted-export.tsx`.
- `app/(workspace)/inventory/export/page.tsx`.
- `app/api/inventory/export/route.ts`.
- `docs/MARKETPLACE_ASSISTED_LISTING.md`.

Updated:

- `components/inventory/inventory-list.tsx`, `inventory-page.tsx`.
- `components/marketplaces/manual-listing.tsx`, `item-marketplace-controls.tsx`.
- `app/(workspace)/marketplaces/page.tsx`.
- `lib/connectors/config.ts`, `lib/photos/archive.ts`.
- `scripts/run-tests.mjs`, `test-marketplace-security.mjs`,
  `test-application-routes.mjs`.
- `eslint.config.mjs` (exclude installed agent tooling).
- `AGENTS.md`, `README.md`, `docs/PRODUCT_SPEC.md`, `ARCHITECTURE.md`,
  `ROADMAP.md`, `PRODUCT_EXPERIENCE.md`, `MARKETPLACE_INTEGRATIONS.md`.

No application dependency, environment file, existing migration, provider adapter,
RLS policy or demo state implementation was modified. Existing untracked
`.agents/` and `skills-lock.json` were left intact.
