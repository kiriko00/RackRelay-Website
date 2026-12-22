# Rackrelay portfolio release

> Current release — [Seller workspace](SELLER_WORKSPACE.md) supersedes the historical rollout below. The home page handles real browser inventory. Existing cloud accounts can sign in. The seven migrations are applied. Public registration and automated posting remain disabled.

## Release decision

**Go for the public portfolio in demo-only mode after the deploy smoke check.** Public registration and marketplace connector operations require separate approval and verification. The portfolio release needs no new migration, database connection, account, or provider credentials.

## Product and visual review

- Rackrelay has a centralized public product name, custom typographic wordmark, favicon, share image, canonical public URLs, privacy and terms pages, and recovery navigation.
- The homepage leads directly to an interactive sample. Adjust a master price, select destinations, and see prepared marketplace prices and methods. The Taste Skill informed the photo-led layout, typography, and restrained functional transitions. The supplied Google Doc and Instagram links were inaccessible in the available web tool.
- The demo uses fictional branded resale records throughout its inventory and editor. Try publishing the Santa Croce bag, retry Depop, confirm simulated manual publication on Poshmark, and simulate a sale. The sales screen records remaining removals. Reset Demo restores the initial state.
- Production Chromium review covered 320, 375, 390, 430, 768, 1024, and 1440 px. The review included the homepage, demo dashboard, inventory, item preparation, create/edit forms, sales, settings, workspace access, and the signed-out dashboard redirect. Desktop and phone-width screenshots are below. Earlier screenshots are in the existing [visual review](VISUAL_REDESIGN.md).

| Desktop | Mobile |
| --- | --- |
| [Homepage](screenshots/home-desktop.jpg) | [Homepage](screenshots/home-mobile.jpg) |
| [Demo workspace](screenshots/demo-desktop.jpg) | [Listing editor](screenshots/editor-mobile.jpg) |
| [Listing preparation](screenshots/preparation-desktop.jpg) | [Interactive sample results](screenshots/interactive-mobile.jpg) |

## Verified behavior and release limits

- Across 70 Chromium page/viewport checks, no page overflow, failed eager images, or uncaught page errors appeared. Axe found zero violations in the tested homepage, editor, and sales states. Keyboard users could reach the skip link, select a destination, and prepare the sample. This covers the tested states and criteria.
- The browser smoke passed sample price changes, photo upload and ordering, independent marketplace overrides, save and refresh, publication retry, sale and removal, ordered ZIP download, deletion, and reset. No privileged or external network requests occurred during the demo workflow. The signed-out route suite passed in both portfolio and private-workspace modes.
- Local unthrottled Chromium measured homepage FCP and LCP at 64 ms at 390 px and 32 ms at 1440 px, with about 251 KiB of resource transfer per navigation. These are local browser samples. Keyboard preparation, title, canonical URL, and the social image request passed.
- ESLint, TypeScript, the production build, 86 unit/integration tests, and 10 server security scenarios passed. Both isolated PostgreSQL suites passed using separate user identities. The marketplace suite applied all seven existing migrations to a local fixture and checked credential grants, RLS, OAuth state, operation fences, sale deduplication, and manual confirmation.
- Next.js and its ESLint configuration were updated to 16.5.1. Compatible transitive fixes brought the final npm audit to zero reported vulnerabilities.
- Production responses use a per-request script nonce, a CSP, clickjacking and MIME-sniffing protection, referrer and permissions policies, and HSTS for HTTPS requests. Inline styles support Next Image and UI positioning. Private pages are excluded from indexing. The build-asset scan checked nonsecret canaries and server secret names. Git ignores the local environment file. A targeted history scan returned zero matches for common Supabase, GitHub, AWS, JWT, and private-key signatures.
- Public signup defaults to closed. The portfolio flag denies real workspace and API traffic. Authorized provider operations require a separate explicit provider allowlist as well as the existing credential and authorization checks. Only enable providers after verifying their approval and acceptance in the relevant environment.
- Existing assisted exports and manual preparation retain distinct seller, provider, and simulation states. Seven destinations support manual preparation. Official seller-template downloads exist for eligible eBay, Depop, and Poshmark accounts. Provider forms and imports remain subject to account and region eligibility. See the [marketplace capability and export evidence](MARKETPLACE_ASSISTED_LISTING.md) and the [existing security review](MARKETPLACE_SECURITY_REVIEW.md).
- The existing public URL still showed Crosslisting at the time of verification. Live marketplace actions, live authenticated browser flows, deployment-specific settings, hosted rate limits, production schema, and physical device/Safari behavior remain unverified. Before enabling general registration, configure Supabase email verification, SMTP, CAPTCHA, redirect allowlists, and rate limits. Establish an operator contact, retention and rights process, and account export/deletion before accepting public accounts. Review the [Supabase production checklist](https://supabase.com/docs/guides/security/production-checklist) and [OWASP ASVS](https://asvs.owasp.org/).

## Assets and name review

- Sample photographs are local Unsplash category references. The credited images illustrate fictional product records and do not establish model authenticity or affiliation. [Photo sources and terms](../public/demo/README.md)
- Marketplace identification assets retain their source references. The Rackrelay monogram and share image are project artwork. [Marketplace asset sources](../public/marketplaces/README.md)
- DM Sans and Instrument Serif are served locally with the SIL Open Font License notices. [DM Sans notice](../app/fonts/DM-Sans-OFL.txt), [Instrument Serif notice](../app/fonts/Instrument-Serif-OFL.txt)
- A preliminary search for “Rackrelay” and “Rack Relay” surfaced an eBay seller handle and unrelated uses. A formal registry and common-law search remains outstanding. [Existing handle usage](https://www.ebay.com/itm/127058874475)

## Deploy and submit

1. In the existing Vercel project, set `RACKRELAY_PORTFOLIO_ONLY=1` for **Production** and **Preview**. Leave `RACKRELAY_ENABLE_REGISTRATION` and `RACKRELAY_APPROVED_PROVIDERS` unset. In the same project, use the existing production branch and deployment URL.
2. Commit and push the release branch.

   ```sh
   git add -A
   git commit -m "Prepare Rackrelay portfolio release"
   git push origin build/final-experience
   ```

3. Use Vercel’s resulting Preview deployment to check the homepage, **Explore demo**, and signed-out `/dashboard`. Merge `build/final-experience` into the branch configured as the project’s **Production Branch** to trigger production deployment. Verify the production URL in a signed-out tab before submitting it. [Existing Vercel URL](https://crosslisting-website-snowy.vercel.app)

**Go/no-go checklist** — The production URL shows Rackrelay, Explore Demo works without signing in, changing the sample price prepares multiple listings, and `/dashboard` sends the visitor to the demo access screen. If any check fails, keep the change in Preview until it passes.

**Portfolio description** — I designed and built Rackrelay, a fashion resale inventory workspace that turns one item into marketplace-specific listings and tracks sales and remaining removals. The public demo lets recruiters try the workflow with fictional inventory, while the private workspace uses Supabase for authentication, owner-scoped data, and private photo storage.
