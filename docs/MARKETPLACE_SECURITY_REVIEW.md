# Marketplace security review — 2026-12-02

This review uses source inspection, synthetic provider responses and isolated
local PostgreSQL. No remote migrations, live marketplace operations, or inspection
of local environment values was performed. `.env.local` remains Git-ignored.

## Findings fixed

1. Privileged services accepted caller-supplied owner strings. They now require
   an opaque actor issued only after verified Supabase identity or signed webhook
   identity. Each service checks the actor again and queries the owned resource.
   A webhook cannot publish, update or manage credentials, and may synchronize
   sales only for its source connection/provider. Delisting the same owner's
   other marketplaces is allowed so a verified sale can remove peer listings.
2. Vinted/Meta owner restrictions were enforced during provisioning but not when
   using existing connections. Every credential use now checks the configured
   owner; changing that assignment also disables older stored connections.
3. Etsy/eBay webhook tenant checks followed token refresh, and eBay's account
   check was optional when account metadata was missing. Signature and required
   tenant checks now precede token refresh or writes. The initial scoped,
   read-only connection lookup is necessary to retrieve the signature key.
4. A publish could use a checkpoint read before acquiring its operation fence.
   It now reloads product inputs and saved provider references after claiming
   the fence. Pending publications are also blocked from repeated publishing.
5. Browser database grants allowed provider references to be altered or deleted.
   New triggers preserve official provider identities/checkpoints and reject
   listing-input changes while an operation is running/uncertain. Direct item
   deletion also respects unresolved-operation fences. A unique connection/
   external-ID index prevents duplicate local representations.
6. A failed publication could overwrite a concurrent Sold listing status. Error
   updates now exclude Sold rows. Provider error fields are no longer echoed,
   including fields named error code that might themselves contain credentials.
7. Privileged photo access checked only an owner/item path prefix. A crafted
   traversal or encoded URL could normalize outside that prefix. Signing and
   download now require a canonical single filename under the verified item;
   tests reject traversal before any Storage access.

Database changes are isolated in
`supabase/migrations/20261202180000_marketplace_security_hardening.sql`, following
the original integration migration. Earlier migration files remain unchanged.

## Requested checks

| Check | Evidence/result |
| --- | --- |
| Secret key exclusively server-side | Key access is confined to `server-only` modules. A production build with nonsecret key/encryption canaries was scanned across all public `.next/static` assets; no secret names or canaries were present. No real secret values were read for this check. |
| Identity and ownership on privileged access | Runtime authorization actors reject owner strings, forged/copied actors, expired/mismatched sessions and excessive webhook permissions. Resource reads filter the verified owner; service-only SQL functions independently check connection/listing/item links. The signature bootstrap is read-only and uses an exact stored connection, provider and environment. |
| Browser credential isolation | Local authenticated/anonymous-role queries cannot read ciphertext, refresh locks or OAuth state. The owner's `SELECT *` and whole-row JSON projection also fail. Safe columns remain owner-RLS protected. |
| OAuth state | Random hashed state is user, browser, provider and environment bound; expires after ten minutes; atomic deletion makes it single-use. PKCE verifiers are encrypted. Local tests reject wrong bindings, expiry and replay. |
| Webhook verification | HMAC/Svix/ECC helpers reject tampering; server tests reject bad signatures and signed wrong-tenant payloads before token refresh or mutation. eBay keys come only from its fixed official endpoint; missing seller metadata rejects processing. |
| Restricted credentials | All Vinted/Meta loads and mutations check the current configured owner before decrypting or making provider requests. Tests cover both unauthorized users and changed assignments. |
| Publish/sale idempotence | Operation fences, checkpoint reloads, pending/live rejection and protected references prevent blind create retries. Etsy retries reuse their draft ID. Sale processing locks the master and deduplicates connection/event identities; conflicting sales remain attention events. |
| Missing credentials | Server tests remove every required provider/shared field in turn. Connection loading, OAuth start and webhook verification all stop before DB/provider access. Provider traffic is globally disabled in these tests. |
| Migration compatibility | All six migrations apply locally. Existing inventory, external IDs, photos and manual sales seeded after the four baseline migrations survive both new migrations. Existing owner sale/delete flows still work; service-only grants, trigger behavior and RLS are exercised. |

## Verification and limits

- `npm run lint`
- `npx tsc --noEmit --incremental false`
- `npm test` (unit tests plus isolated server security scenarios)
- `node scripts/test-marketplace-db.mjs /absolute/path/to/pglite/dist/index.js`
- `npm run build -- --webpack`
- `node scripts/check-browser-secrets.mjs` following a build with its documented
  nonsecret canaries. This scan reads browser assets, never `.env.local`.

Results: lint and TypeScript passed; 58 unit tests and six isolated server
security scenarios passed; all six migrations and the populated-upgrade/SQL
regressions passed locally. The production Webpack build passed. All 60 public
build assets passed the canary scan. No application dependency was added.

The PostgreSQL runtime is installed in a disposable directory outside the app;
no application dependency was added. Source checks follow Supabase's
[verified server identity guidance](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs)
and [column-level grant model](https://supabase.com/docs/guides/database/postgres/column-level-security).

Compatibility is verified against the version-controlled baseline, not against
an independently inspected deployed database. Remote schema drift, provider
approval and real end-to-end acceptance remain unverified. Review both pending
migrations before deployment. Unknown external creates or crashed operation
fences still require provider reconciliation; there is no automatic blind
republishing or promise that marketplaces cannot sell an item simultaneously.
