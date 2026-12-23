# Rackrelay public launch

> Current release — [Seller workspace](SELLER_WORKSPACE.md) supersedes the historical rollout below. The public homepage links to the browser editor at `/local` and private accounts. See the seller workspace guide for registration, privacy requests and deployment status.

## Release status

The public homepage and optional interactive demo can ship with account access off. Keep public registration closed until the two-account staging check, email delivery, abuse protection, and privacy request process have passed. Marketplace API approvals are independent of inventory, manual listing preparation, and exports. The private request form requires the eighth migration.

## Historical design and verification

The earlier homepage stacked a headline, sample panel and workflow section. The redesign keeps a photographic workwear frame alongside the master item and its destination editor. Selecting a destination switches the editable price and description while the master item stays in view. Phones place the photo and controls in normal scroll order. The photographic hierarchy and pacing draw on the rendered Nothing reference. [Nothing US](https://us.nothing.tech/)

[Desktop before](screenshots/launch/before-desktop.jpg) · [Desktop after](screenshots/launch/after-desktop.jpg) · [Mobile before](screenshots/launch/before-mobile.jpg) · [Mobile after](screenshots/launch/after-mobile.jpg) · [Prepared listing on mobile](screenshots/launch/prepared-mobile.jpg)

- Chromium and WebKit passed 30 page and viewport combinations each at 320, 390, 768, 1024, and 1440 px. They exercised destination selection, independent edits, and account-form navigation. Chromium’s automated accessibility pass reported zero violations in the tested homepage state.
- Chromium also passed the end-to-end demo with photo upload/order, local inventory persistence, listing preparation, publish retry, sale, pending removal, ZIP download, deletion and reset. It recorded zero provider or privileged requests. Signed-out protected routes and API denial passed in both release modes.
- ESLint, TypeScript and the production build passed. The suite passed 87 tests, 12 server scenarios and both isolated PostgreSQL suites, including owner/foreign user checks. npm audit reported zero vulnerabilities. The public bundle scan found no server-only secret names or test canaries.
- Real signup, delivery, sign-in/out, recovery and authenticated browser workflows remain outstanding in an authorized Supabase staging project. The local recovery action was tested against a controlled auth service double. Two-identity database tests exercised PostgreSQL policies. Seller upload acceptance remains outstanding for all three import providers.

### Route and account switches

| Setting | Effect |
| --- | --- |
| `RACKRELAY_PORTFOLIO_ONLY=1` | Homepage, legal pages and isolated demo remain public. Real account access, protected workspace routes and write APIs are unavailable. |
| `RACKRELAY_PORTFOLIO_ONLY=0` with registration unset | Existing accounts can sign in. The inventory workspace and manual workflows run without marketplace credentials. |
| `RACKRELAY_ENABLE_REGISTRATION=1` | Signup opens only with account access on, a valid `NEXT_PUBLIC_SITE_URL`, a Turnstile site key and a monitored private request form or valid public privacy contact. Supabase dashboard settings must also permit email signup. |
| `RACKRELAY_APPROVED_PROVIDERS` unset | Provider API operations remain disabled. Manual preparation and eligible template downloads remain available to signed-in users. |

## Marketplace acceptance

All seven destinations use official domains. No documented seller URL contract for passing Rackrelay listing fields was found. The links carry no product data. Public destination checks establish routing or authentication requirements. **Live seller imports accepted in this review: zero.**

| Marketplace | Signed-out destination evidence | Method and seller steps |
| --- | --- | --- |
| eBay | [Sell](https://www.ebay.com/sl/sell) rendered publicly. [Reports uploads](https://www.ebay.com/sh/reports/uploads) redirected to sign-in. | In Seller Hub → Reports → Upload, get the **Create drafts** template for your category. Prepare the CSV in Rackrelay, upload it, then check the report and draft. Add photos and finish the draft on eBay. [Official template documentation](https://pages.ebay.com/sh/reports/help/uploadable-file-feeds/) |
| Depop | [Selling Hub](https://www.depop.com/sellinghub/) led to login in the web verification. Automated HTTP access was blocked. | Where the CSV tool appears, download its Google Sheet, save the import sheet as CSV and map it once. Upload the prepared file, then check drafts, add photos and review. Otherwise, use Selling Hub → Drafts → Add draft and paste prepared details. [Official listing steps](https://depophelp.zendesk.com/hc/en-gb/articles/8608273715217-Listing-on-web) |
| Poshmark | [Create Listing](https://poshmark.com/create-listing) redirected to login. | Eligible Ambassadors and Brand Partners can get their Bulk Upload template. Use Online Cloud + Draft first and add photos after import. Only use the Photos on Your Computer CSV + separate JPEG/PNG ZIP after reviewing the immediate publication risk and matching SKUs. [Template guide](https://support.poshmark.com/s/article/Bulk-Upload-Templates?language=en_US) · [ZIP guide](https://support.poshmark.com/s/article/Zip-file-for-Bulk-Upload?language=en_US) |
| Etsy | The previous deep link returned 404. [Shop Manager Listings](https://www.etsy.com/your/shops/me/tools/listings) redirected to sign-in. | In Listings choose Add a listing, paste fields, upload photos, and complete eligibility, category and shipping. Etsy documents copying existing listings and no bulk upload for new listings. [Listing guide](https://help.etsy.com/hc/en-us/articles/115015628707-How-to-Create-a-Listing) |
| Vinted | [Create item](https://www.vinted.com/items/new) redirected to account registration. | For ordinary sellers, fill the form, add ordered photos, confirm local condition and parcel size, and use the explicit EUR or GBP price where applicable. Ordinary seller file import remains unverified. [Seller terms](https://www.vinted.com/terms-and-conditions) |
| Grailed | [Sell](https://www.grailed.com/sell) redirected to signup in the web verification. | Sign in, finish payment setup and create a new listing with prepared fields and ordered photos. No public file import verified. [Selling guide](https://support.grailed.com/hc/en-us/articles/30282427510797-How-do-I-sell-an-item) |
| Facebook Marketplace | [Create item](https://www.facebook.com/marketplace/create/item) led to login or the general Marketplace page when signed out. | For eligible accounts, choose Create new listing → Item for sale if the general page opens. Paste fields and add photos, location and fulfillment. The personal spreadsheet format and access remain unverified. [Marketplace help](https://www.facebook.com/help/1943158472539049) |

### Seller test with an official file

1. Use an eligible seller account and prepare one controlled item first. Choose the draft workflow. Export a fresh official template from the seller tool and retain its instructions.
2. In Rackrelay, open the item and choose **Prepare listing → Prepare import**. Upload the CSV import sheet, check metadata and required mappings, enter verified taxonomy and condition values, and choose **Save column mapping**. This stores column choices only on that browser. The same provider, mode, header row and ordered headers must match for reuse. Each export still requires seller review.
3. Check title, description (including punctuation and line breaks), price override, brand, size, condition, category and unique SKU in the preview. Download the file and use the seller tool above. Record acceptance from the provider’s processed report and the resulting draft. Verify cover/alternate photo order and use separate ordered photos where the template has no photo association.
4. For bulk acceptance, repeat with two distinct SKUs and different overrides. Review warnings, category differences and provider errors before retrying. Keep Poshmark ZIP mode separate from draft acceptance because the ZIP workflow can publish. Confirm publication in Rackrelay only after the external listing actually exists.

## Enable accounts after staging acceptance

1. Use an isolated Supabase staging project with existing version-controlled migrations. Keep the Data API and private photo policies verified. Follow the [backend setup](BACKEND_SETUP.md). Set **Authentication → URL Configuration** to the matching HTTPS origin and allow exact callback, confirmation, and reset URLs. Enable email verification, configure and verify custom SMTP delivery, set production-appropriate Auth rate limits, and enable Cloudflare Turnstile in Supabase Auth with the matching secret. Configure Turnstile with the approved hostnames. Enforce abuse controls for auth routes at the host where available. [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) · [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
2. Configure Supabase Auth to send eight-digit codes with a 15-minute expiry. Use [confirmation](../supabase/templates/confirmation.html) for **Confirm signup** and [recovery](../supabase/templates/recovery.html) for **Reset password**. Both use `{{ .Token }}` so click tracking cannot rewrite credentials. Keep the SMTP key in hosted Supabase Auth, and never in app source or the browser. Check Brevo sender and phone verification and limit transactional content retention. [Email template guide](https://supabase.com/docs/guides/auth/auth-email-templates)
3. In staging, set the variables below with the staging host and staging Supabase keys. Create two isolated accounts. Confirm email, sign in/out, reset the password and check expired and previously used codes. Create, edit and reload inventory with ordered photos and overrides. Use signed-in account B to confirm it cannot open account A’s item, photo, export or sale. From A, prepare and inspect a CSV and ZIP, record two genuine seller declarations in the isolated workspace, record a sale, reload and complete its pending removal. This is separate from the earlier PostgreSQL policy tests.
4. Monitor the private data request queue in Supabase and test the form under Settings before enabling public signup. The operator must verify account ownership independently, return only that account’s data via a secure channel, and document retention and deletion timing. Deletion must cover Storage objects, remaining provider authorization if configured, owned rows and the auth identity. Establish who owns and processes requests and update the privacy notice with actual service details as needed.
5. In Vercel set these Production variables after staging passes. Keep previews demo-only unless they point to an isolated approved backend.

   ```dotenv
   RACKRELAY_PORTFOLIO_ONLY=0
   RACKRELAY_ENABLE_REGISTRATION=1
   NEXT_PUBLIC_SITE_URL=https://crosslisting-website-snowy.vercel.app
   NEXT_PUBLIC_SUPABASE_URL=<production project URL>
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<production publishable key>
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=<approved public site key>
   RACKRELAY_PRIVATE_REQUESTS=1
   ```

   Leave `RACKRELAY_APPROVED_PROVIDERS` unset. Push the release branch, smoke-test the Vercel Preview, and merge to the configured production branch to deploy. Check signup, email delivery, existing sign-in, and signed-out access on the final URL. Until staging passes, use `RACKRELAY_PORTFOLIO_ONLY=1` and leave registration and provider approvals unset.
