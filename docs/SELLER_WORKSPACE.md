# Rackrelay seller workspace

The homepage lets you try four sample items, starting with a suede shoulder bag. Scroll the rack on desktop, swipe a photo or use the arrow buttons. The tag switches marketplaces. Each price you edit stays with that item and marketplace until you reload. The examples never enter your inventory.

The browser editor lives at `/local`. Older bookmarks such as `/#new` and `/#inventory` still open it. It uses a separate IndexedDB database named `rackrelay-seller`.

## Selling without API access

1. Add a title and up to 12 photos. Save a draft or add a positive price and choose marketplaces to prepare listings. Photos are stored as JPEG copies up to 2,048 pixels on the longest edge. Keep originals.
2. Change a destination's title, description or price independently. Switching currency requires an explicit amount. Review all details and seller eligibility. A prepared listing can still require photos, category, shipping or other marketplace fields.
3. Copy fields or the description and open the official seller page. A listing ZIP contains text and any ordered photos for manual use. Eligible sellers can also fill their own eBay, Depop or Poshmark templates. See [seller acceptance](PUBLIC_LAUNCH.md#marketplace-acceptance). An import or opening a page never confirms publication.
4. After posting, confirm the listing yourself. Record a sale from the item, then use Sales to resolve remaining live listings on their respective sites. Only listings you confirmed are tracked for removal. No external synchronization, automatic posting or automatic removal is implied.

## Storage and transfer

- Local records are specific to the site origin and browser profile. Browser data can be cleared or evicted and anyone using the same profile can see it. Writes use per-item revisions and a single IndexedDB transaction. A conflicting tab must reload.
- Use Storage & imports for backups. Keep all JSON parts private. Restore skips existing IDs. CSV import creates unsold drafts and supports up to 500 rows per batch. CSV exports are spreadsheet-safe reports, not full backups.
- Signed-in users may copy an unlisted USD item from this browser through Inventory → Import from browser. The existing authenticated save path rechecks the account, validates the payload and uses a stable item ID for retries. Sales, confirmations and private browser storage locations are excluded. The resulting draft is independent. Choose one workspace for ongoing edits. Large upload batches are resized before transfer.
- The account workspace still uses Supabase Auth, RLS, server-side ownership checks and private Storage. New sellers can register in production and use their verified account across devices. Previews retain the portfolio gate. Legacy demo links return to the homepage in production, and simulation data is never imported.

## Release boundaries

The seventh migration was applied with owner approval after isolated PostgreSQL tests. Supabase recorded version 20261222233859. The repository uses that version to prevent replay. Do not apply a second copy under the earlier draft timestamp.

The eighth migration, `20261223001355_privacy_requests.sql`, is applied. Under Settings → Private data requests, authenticated sellers can ask a question or request an export or deletion. The operator monitors `public.privacy_requests` in the Supabase Table Editor, verifies ownership, marks the request reviewing, responds through the response field and closes it after handling it. Never put credentials or download links in replies. A request alone cannot delete data. Sellers can read their own requests and submit one open request per type. They cannot set or edit the owner, response or status.

## Accounts and verification

Production signup requires email verification and a password of at least eight characters. Brevo sends an eight-digit code that expires after 15 minutes. Cloudflare Turnstile protects the account forms. The private request form stays available under Settings. See the [launch guide](PUBLIC_LAUNCH.md) for the configuration. Automated marketplace operations are disabled.

I tested registration with two temporary sellers. Both received their own confirmation emails and reached onboarding. I reset one password by email and signed back in. I used separate test sessions for the inventory checks and confirmed an edit appeared in a second browser signed in with the new password.

I checked photo access, price overrides, exports, stale edits and cross-account access. Retrying the same sale created one record and two removal tasks. Both cleared after manual confirmation. I removed the test items, photos and accounts. The marketplace links were test records. Nothing was posted to an external marketplace.
