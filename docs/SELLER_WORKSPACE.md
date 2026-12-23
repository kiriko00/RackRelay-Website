# Rackrelay seller workspace

The homepage at `/` explains listing preparation with a seven-market guide and desktop and mobile captures of the editor. The browser editor is at `/local`. Existing bookmarks such as `/#new` and `/#inventory` reopen that editor on the same origin. It uses a separate IndexedDB database named `rackrelay-seller` with no example inventory or simulated actions. The horizontal navigation keeps the editor, inventory, listings and sales within reach. A green and white workspace, a sage photographic banner, local fonts and compact ruled lists distinguish actions from data. The banner is generated editorial artwork, never listing content.

## Selling without API access

1. Add a title and up to 12 photos. Save a draft or add a positive price and choose marketplaces to prepare listings. Photos are stored as JPEG copies up to 2,048 pixels on the longest edge. Keep originals.
2. Change a destination's title, description or price independently. Switching currency requires an explicit amount. Review all details and seller eligibility. A prepared listing can still require photos, category, shipping or other marketplace fields.
3. Copy fields or the description and open the official seller page. A listing ZIP contains text and any ordered photos for manual use. Eligible sellers can also fill their own eBay, Depop or Poshmark templates. See [seller acceptance](PUBLIC_LAUNCH.md#marketplace-acceptance). An import or opening a page never confirms publication.
4. After posting, confirm the listing yourself. Record a sale from the item, then use Sales to resolve remaining live listings on their respective sites. Only listings you confirmed are tracked for removal. No external synchronization, automatic posting or automatic removal is implied.

## Storage and transfer

- Local records are specific to the site origin and browser profile. Browser data can be cleared or evicted and anyone using the same profile can see it. Writes use per-item revisions and a single IndexedDB transaction. A conflicting tab must reload.
- Use Storage & imports for backups. Keep all JSON parts private. Restore skips existing IDs. CSV import creates unsold drafts and supports up to 500 rows per batch. CSV exports are spreadsheet-safe reports, not full backups.
- Signed-in users may copy an unlisted USD item from this browser through Inventory → Import from browser. The existing authenticated save path rechecks the account, validates the payload and uses a stable item ID for retries. Sales, confirmations and private browser storage locations are excluded. The resulting draft is independent. Choose one workspace for ongoing edits. Large upload batches are resized before transfer.
- The account workspace still uses Supabase Auth, RLS, server-side ownership checks and private Storage. Production allows existing accounts. Previews retain the portfolio gate. Legacy demo links return to the homepage in production, and simulation data is never imported.

## Release boundaries

The seventh migration was applied with owner approval after isolated PostgreSQL tests. Supabase recorded version 20261222233859. The repository uses that version to prevent replay. Do not apply a second copy under the earlier draft timestamp.

The eighth migration, `20261223001355_privacy_requests.sql`, is applied. Under Settings → Private data requests, authenticated sellers can ask a question or request an export or deletion. The operator monitors `public.privacy_requests` in the Supabase Table Editor, verifies ownership, marks the request reviewing, responds through the response field and closes it after handling it. Never put credentials or download links in replies. A request alone cannot delete data. Sellers can read their own requests and submit one open request per type. They cannot set or edit the owner, response or status.

Public signup remains closed until outbound email and production challenges are active. Supabase requires verified email and passwords of at least eight characters. Configure the confirmation and recovery templates, approved URLs and Turnstile as described in [public launch](PUBLIC_LAUNCH.md). Use `RACKRELAY_PRIVATE_REQUESTS=1` for the monitored form. A separate opt-in controls signup. The browser workspace works with registration closed. Keep public registration closed until the email, CAPTCHA, privacy contact and two-account acceptance steps in [public launch](PUBLIC_LAUNCH.md) are complete. Provider approval, credentials and live seller tests are still separate requirements. No seller credentials are required to prepare or download a listing.
