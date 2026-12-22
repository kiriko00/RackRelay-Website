# Official marketplace integration layer

> Current release — [Seller workspace](SELLER_WORKSPACE.md) supersedes the historical rollout below. The home page handles real browser inventory. Existing cloud accounts can sign in. The seven migrations are applied. Public registration and automated posting remain disabled.

## Assisted file workflows — 2026-12-11

Read `MARKETPLACE_ASSISTED_LISTING.md` for current no-developer-access transfer
options. The capability model distinguishes official API publishing, documented
file imports, manual preparation and unavailable features. eBay/Depop/eligible
Poshmark template exports are read-only and never call these connectors. No
documented prefilled URL is implemented. Existing access/security gates remain.

## December 2026 manual-workflow extension

`PRODUCT_EXPERIENCE.md` describes the current UI and the additional
`20261222233859_manual_assisted_workflows.sql` migration. All seven marketplaces
now support manual preparation and explicit user publication/removal declarations.
These never become API confirmations. Existing API-managed/uncertain listings
must still be reconciled through their protected workflow; manual confirmation
cannot bypass that fence. Provider approval, credentials and live acceptance
remain outstanding. No remote migration or real marketplace operation was run.

This guide supersedes earlier no-adapter statements in the backend/lifecycle
guides. Contracts were reviewed against the official sources below on 2026-11-23.
Implementation and mocked/local tests are not live provider certification. No
remote migration, account connection, or real provider mutation was performed.

## Migration and deployment

New: `supabase/migrations/20261123183000_marketplace_integrations.sql`, followed by
`supabase/migrations/20261202180000_marketplace_security_hardening.sql`. All four
prior migrations must already be applied. Review both files, confirm the linked
project, and run these yourself from the repository root:

```sh
npx supabase migration list --linked
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

The dry run should propose the integration and security migrations if the lifecycle
milestone is applied. Do not repair history or reapply old SQL blindly. Restart
Next.js after configuring the server environment. No remote SQL was run here.

## Environment variable names (no values)

Shared, server-only:

- `MARKETPLACE_APP_ORIGIN` — trusted application origin, not inferred from Host.
- `MARKETPLACE_TOKEN_ENCRYPTION_KEY` — securely generated 32-byte hexadecimal key.
- `SUPABASE_SECRET_KEY` — server-only Supabase secret/service-role key. Never
  prefix it with NEXT_PUBLIC or use it in ordinary inventory/browser clients.

eBay:

- `EBAY_ENV` — Sandbox by default; Production requires its separate keyset/RuName.
- `EBAY_CLIENT_ID`
- `EBAY_CLIENT_SECRET`
- `EBAY_RUNAME`
- `EBAY_WEBHOOK_VERIFICATION_TOKEN` — for Notification endpoint verification.

Etsy:

- `ETSY_KEYSTRING`
- `ETSY_SHARED_SECRET`
- `ETSY_REDIRECT_URI`
- `ETSY_WEBHOOK_SECRET` — official dashboard secret when enabling webhooks.

Depop:

- `DEPOP_CLIENT_ID`
- `DEPOP_CLIENT_SECRET`
- `DEPOP_REDIRECT_URI`
- `DEPOP_ENV` — optional Production/partner Staging selection.

Vinted, assigned to one explicitly authorized Pro business:

- `VINTED_ENV` — Sandbox by default; Production uses separate credentials.
- `VINTED_ACCESS_KEY`
- `VINTED_SIGNING_KEY`
- `VINTED_OWNER_USER_ID` — assigned Crosslisting user.

Meta, assigned to one approved partner seller:

- `META_ACCESS_TOKEN`
- `META_CATALOG_ID`
- `META_SELLER_ID`
- `META_SELLER_NAME`
- `META_GRAPH_VERSION` — supported version approved for this partnership.
- `META_OWNER_USER_ID`
- `META_PARTNER_APPROVED` — explicit administrator confirmation of approval.

Do not put values in source, logs, screenshots, this guide, or chat. Vinted/Meta
business credentials are never shared across unrelated users. A future multi-
business administrator provisioning UI is not included. Missing configuration
disables only that connector; missing Depop/Vinted/Meta configuration makes no
external requests. No application dependency or environment value was changed.

## OAuth and account setup

Register these exact paths under MARKETPLACE_APP_ORIGIN:

| Provider | OAuth callback path |
| --- | --- |
| eBay | `/api/marketplaces/ebay/callback` |
| Etsy | `/api/marketplaces/etsy/callback` |
| Depop | `/api/marketplaces/depop/callback` |

Etsy/Depop redirect settings must exactly match those HTTPS URLs. For eBay,
register the callback URL in its portal and configure the resulting **RuName**,
not the callback URL, as EBAY_RUNAME. Use a public HTTPS development origin where
the provider requires one; never disable state checks to fix redirect problems.

Connect is an authenticated, same-origin POST. State is random, hashed, owner/
browser/environment-bound, expires after ten minutes, and is atomically consumed
once. The browser-binding cookie is HttpOnly/SameSite; Etsy/Depop use S256 PKCE
with encrypted server-side verifiers. Callback errors never echo codes/responses.
Refresh leases serialize single-use token rotation. An ambiguous refresh/crash
requires reconnection, not reusing a potentially consumed refresh token.

Disconnect clears local access/refresh/webhook credentials. It does not remove
external listings or promise remote token revocation. Revoke remaining app
authorization in the provider account if needed.

### eBay manual setup

1. Register an eBay developer app/keyset and Sandbox seller/test buyer. Configure
   its Sandbox RuName/accept URL and required OAuth scopes, then connect the
   Sandbox seller rather than the production account.
2. Opt into Business Policies and create payment, fulfillment and return policies
   for EBAY_US. Create and enable a real inventory location using official seller
   tools/APIs; the app does not invent warehouse addresses or policies.
3. Use Check seller setup. A sole location/policy is selected automatically;
   otherwise enter the desired IDs and verify/save. Missing location/policies
   remain explicitly Setup required.
4. Supply each listing's leaf category ID, category-supported condition enum and
   required aspects. Provider taxonomy, identifiers, media and shipping rules
   remain authoritative; local validation is not guaranteed provider acceptance.
5. This milestone supports fixed-price quantity-1 EBAY_US/USD physical fashion.
   Choose compatible flat-rate policies. Auctions, variants, calculated package
   shipping, other marketplaces and region-specific API digital signatures need
   additional implementation/testing.
6. Test inventory/offer/publish/update/withdraw/paid-order/sale-delist behavior in
   Sandbox before deliberately selecting Production and its separate keyset.

### Etsy manual setup

1. Register an approved app/access level. Seller Apps are limited to the owner's
   shop; broader third-party use requires appropriate Personal/Commercial access.
2. Configure the HTTPS redirect, keystring and shared secret and authorize the
   active shop owner. Current official v3 requests require keystring and secret
   together in the server-side x-api-key header.
3. Shop discovery records its ID/currency. The inherited price is USD; a non-USD
   Etsy shop is blocked rather than silently treated as USD-compatible.
4. Supply taxonomy, shipping profile, processing/readiness profile, return policy,
   who-made and when-made IDs/values in marketplace configuration.
5. Explicitly verify vintage manufacture at least 20 years ago, genuinely handmade
   seller/collective goods, or craft supplies. A normal modern secondhand item
   does not become Etsy-eligible by selecting Etsy. Production partners, variants,
   digital products and special GPSR/economic-operator flows are not included.
6. Etsy has no general Sandbox. Draft/image/activation/deactivation calls are real;
   activation can incur listing fees. Test only with an authorized shop and
   compliant items, not fake goods.

## Capabilities and access gates

| Provider | Implemented adapter | Access/setup |
| --- | --- | --- |
| eBay | OAuth/refresh, inventory + offer publish/update/withdraw/status, orders, signed hooks | Sandbox first; developer credentials, consent, location, policies |
| Etsy | PKCE/refresh, draft + images + inventory/price + activate/update/deactivate/delete draft, receipts, signed hooks | Approved app, active shop, eligible physical items/policies |
| Depop | PKCE/rotating refresh, SKU create/update/read/delete, orders, signed hooks | Provisioned partner client; webhook access where permitted |
| Vinted | HMAC, ontology, create/update/delete/status, orders, signed hooks | Allowlisted Pro account and separate environment keys |
| Facebook | Partner seller setup/status and item create/update/delete/batch status | Approved partnership/catalog/country/seller |
| Poshmark/Grailed | Manual prepared title/description/price/photos, copy/open, explicit Live confirmation | No supported official automation |

No provider was connected or live-certified here. eBay/Etsy can be exercised after
the migration, credentials, consent and prerequisites. Depop, Vinted and Meta
additionally require approval/provisioning. Vinted/Meta renewal is administrator-
managed, not invented OAuth. No real provider requests occur in unit tests.

Vinted requires an explicit EUR/GBP price; no master USD conversion is attempted.
Use ontology category/size/package IDs and the current condition item attribute,
not deprecated status_id. Ontology V1 remains until Vinted enables V2 for the
integration. Respect provider media limits (Vinted 5 MB; Depop eight images).

Meta's partner feed is not Content Library. Review partnership, catalog-country
and seller-business restrictions with Meta; it is not general seller access for
every reseller. Seller uploads/item batches are asynchronous. Finished ingestion
does not prove Marketplace distribution, so the adapter never labels mere feed
acceptance Live. Error-free completed deletion can confirm catalog removal.
General Marketplace seller order/sales/webhook access is not claimed.

## Security and database boundaries

- marketplace_connections has owner RLS and safe metadata read grants; browser
  grants explicitly exclude encrypted tokens, webhook secrets and refresh leases.
  Even the owner's SELECT * is denied. Only the server role reads credentials.
- Tokens/verifiers/secrets use AES-256-GCM with random nonces and owner/connection/
  provider/environment/purpose-associated data. Preserve the encryption key;
  losing/changing it without a rotation plan requires reconnecting all accounts.
- marketplace_oauth_states has no anonymous/authenticated access. Sync runs and
  events have owner-only reads, server writes, safe status/error fields and no
  raw customer/token payloads. Unique source event IDs deduplicate sales.
- Existing inventory RLS remains unchanged. New invoker-rights service-only RPCs
  use empty search paths and explicitly verify connection/listing/owner links.
  Normal inventory/manual-sale CRUD still uses the user's session/RLS.
- Connection/listing integrity triggers reject cross-owner/provider links. Browser
  clients cannot forge or move verified provider sale-source attribution, even on
  an owned sale; that provenance is restricted to the server processing role.
- User actions verify server identity and same origin. Webhook identity derives
  from a stored connection plus provider signature, never a submitted user ID.
- Privileged service entry points require an opaque authorization actor issued
  after verified session/signature checks, and recheck its identity and scope.
  Passing an owner ID or a copied actor is not authorization. Every Vinted/Meta
  use rechecks the configured owner, including previously stored connections.
  Signed Etsy/eBay tenant checks happen before seller token refresh or writes.
- A running/uncertain operation fences duplicate publications and item edits.
  Atomic finish locks master/listing: a concurrent sale cannot be overwritten by
  a late publish response; another live listing instead requires delisting.
- Product data and external checkpoints are reloaded after the operation fence.
  Pending publications cannot be republished. Browser clients cannot clear or
  replace provider identities/checkpoints, and direct deletes cannot discard
  unresolved operations. A failed publish cannot overwrite a concurrent Sold.
- Stored/returned HTTP errors contain fixed status descriptions, not remote
  response fields that might echo credentials.
- Next development logs exclude callback URLs. Configure deployment/CDN/proxy/APM
  logging to redact callback queries, Authorization, cookies, token bodies and
  signed photos too. Application code does not log these or raw provider errors.

## Publishing, edits and sales

```text
master + listing-local overrides/config + ordered owned photos
  -> independent access/auth/account/field validation
  -> provider-specific transformer -> official adapter
  -> checkpoint external references -> atomic status/run completion
```

The raw master record, purchase cost and private notes are not sent. Owned private
photos use short-lived signed URLs; Etsy receives official file uploads. Never
log signed URLs. Privileged signing/download requires a canonical filename in
the verified owner's item folder; path traversal and encoded URLs are rejected.
Meta requires explicit stable public product/image URLs: the
private inventory detail page is not a public product page.

Saving persists inventory only. Marketplace Review shows provider validation and
configuration separately from historical internal Draft/Ready save checks. Publish
ready listings validates each selected provider independently. A failure does not
undo another provider's confirmed success. Push updates is explicit; sync errors
remain actionable without claiming an externally live listing has been removed.
Poshmark/Grailed Live requires explicit user confirmation and a matching HTTPS URL.

eBay checkpoints deterministic SKU/offer references; Etsy checkpoints its draft ID
before images/activation; Vinted checkpoints item reference/UUID. Async responses
remain pending. Unknown outcomes are reconciled, never blindly re-created.

```text
signed event / authorized order read / manual sale
  -> exact connection-scoped external ID/SKU match (never title)
  -> atomic sale + master Sold + source Sold + delisting requirements
  -> independent other-live-connector requests
  -> confirmed / pending / error per destination
```

Unmatched/unsupported-quantity orders and conflicting sales are visible attention
events. A manual sale links to a provider event only when source, amount and
currency agree. Fees/shipping are not fabricated from a provider total; unknown
costs remain NULL and approximate net discloses the zero-cost assumption.

Vinted ITEM_SOLD has no price. It immediately records verified Sold and starts
peer delisting, while financial details await its official order endpoint. It
never creates an estimated financial sale. Retried events are deduplicated;
temporary missing order details return a retryable failure and can be completed
through Manual Sync. Actual order date replaces the provisional receipt time.

Sync marketplaces polls authorized sales-capable providers and retries durable
delisting requirements. Each request handles at most three order pages and saves
a continuation cursor; run again if more remain. eBay/Etsy/Depop order hooks fetch
the specific official order. The services are reusable by future authorized jobs,
but no scheduler/continuous worker has been deployed. Reconcile statuses on item
details or through supported hooks. Pending/error never means confirmed removal.

## Webhook paths

Use the public HTTPS application origin plus its connection UUID:

| Provider | Path | Setup/verification |
| --- | --- | --- |
| eBay | `/api/marketplaces/webhooks/ebay/CONNECTION_ID` | GET challenge; signed Notification POST verified with official ECC public key; manually subscribe to authorized ORDER_CONFIRMATION |
| Etsy | `/api/marketplaces/webhooks/etsy/CONNECTION_ID` | Configure order.paid in official dashboard and signing secret; ID/timestamp/raw-body HMAC |
| Depop | `/api/marketplaces/webhooks/depop/CONNECTION_ID` | Register action when client permits; returned secret encrypted; timestamp/raw-body HMAC |
| Vinted | `/api/marketplaces/webhooks/vinted/CONNECTION_ID` | Official registration; returned key encrypted; X-Vpi-Webhook-Hmac-Sha256 |

No Meta seller-order webhook is invented. eBay/Etsy subscriptions are manual in
official tools; Depop/Vinted offer registration where permitted. HMAC replay
tolerance is five minutes. Stable provider sale IDs are database-deduplicated.
Completion is acknowledged only after durable processing; transient failures ask
the provider to retry. Payload resource URLs are never arbitrarily fetched.

## Checks, acceptance and known limits

```sh
npm run lint
npx tsc --noEmit --incremental false
npm test
npm run build -- --webpack
```

Optional `scripts/test-marketplace-db.mjs` accepts an absolute PGlite module path
installed outside the repository. It applies all SQL to an in-memory Supabase-
like schema and checks secret-column grants/RLS, ownership, operation fences,
duplicate sales/events, publish-versus-sale races, and pending/confirmed delisting.
It upgrades populated pre-integration fixtures, not only an empty database.
It never connects to Supabase. The disposable test package is not an app dependency.

`npm test` also runs isolated server security tests with all network access
disabled. See [the security review](MARKETPLACE_SECURITY_REVIEW.md) for the
2026-12-02 audit, browser-asset check and exact verification limits.

Live acceptance remains required: two-user isolation, OAuth replay/expiry/rotation,
seller setup, compliant Sandbox/test-shop listing/photos/update/removal, rate-limit/
timeout errors, signed duplicate events, competing sales and partial delist failure.
All provider HTTP test responses are explicit test doubles, never runtime fallback.

Known limitations: no durable background executor, automatic recovery of crashed
running-operation/refresh fences, automated key rotation, refunds/restock/partial
quantities, multi-business provisioning UI, or live provider certification. A
create with unknown outcome/no saved ID requires provider reconciliation first;
no Etsy idempotency header is invented. Administrators must inspect the provider
before resolving stale fences. There is no zero-double-sale guarantee. Provider
approval, taxonomy/media/compliance requirements and hosting execution limits are
real blockers, not reasons to introduce scraping or fake successes.

## Official references

- [eBay Sell guides](https://developer.ebay.com/develop/guides/sell/)
- [eBay Inventory OpenAPI](https://developer.ebay.com/api-docs/master/sell/inventory/openapi/3/sell_inventory_v1_oas3.json)
- [eBay Fulfillment OpenAPI](https://developer.ebay.com/api-docs/master/sell/fulfillment/openapi/3/sell_fulfillment_v1_oas3.json)
- [eBay OAuth](https://developer.ebay.com/develop/guides/sell/authorization)
- [eBay Notification API](https://developer.ebay.com/develop/api/sell/notification_api)
- [Official eBay event SDK](https://github.com/eBay/event-notification-nodejs-sdk)
- [Etsy v3](https://developers.etsy.com/documentation/)
- [Etsy OpenAPI](https://www.etsy.com/openapi/generated/oas/3.0.0.json)
- [Etsy authentication](https://developers.etsy.com/documentation/essentials/authentication/)
- [Etsy webhooks](https://developers.etsy.com/documentation/essentials/webhooks/)
- [Depop OpenAPI](https://partnerapi.depop.com/api-docs/openapi.yaml)
- [Depop OAuth](https://partnerapi.depop.com/api-docs/getting-started/your-first-oauth-connection/)
- [Depop signatures](https://partnerapi.depop.com/api-docs/how-to-guides/validate-webhooks/)
- [Vinted Pro](https://pro-docs.svc.vinted.com/)
- [Vinted OpenAPI](https://pro-docs.svc.vinted.com/downloads/api.yml)
- [Meta seller API](https://developers.facebook.com/docs/marketplace/partnerships/sellerAPI/)
- [Meta item API](https://developers.facebook.com/docs/marketplace/partnerships/itemAPI/)

Official authorization preserves consent, documented capabilities and access
boundaries. Missing access is never permission for passwords, private endpoints,
Selenium, scraping, or browser bots.
