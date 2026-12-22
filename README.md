# Rackrelay

Rackrelay is an inventory and listing workspace for fashion resellers. It keeps the record for one physical item together even when a seller prepares different titles, descriptions, and prices for multiple marketplaces.

**Try the portfolio demo** at the existing Vercel project URL after deploying this release. Open **Explore demo**, edit the sample bag, and try simulated publishing, a sale, and one pending removal. Reset Demo restores the starting inventory. [Vercel project URL](https://crosslisting-website-snowy.vercel.app)

![Rackrelay public homepage with an interactive listing example](docs/screenshots/home-desktop.jpg)

## What works

- The public homepage prepares fictional listing previews from a price and selected destinations. The browser-local demo supports item creation and editing, photo ordering, independent marketplace overrides, simulated publishing and retries, sale recording, and removal tasks.
- The private workspace supports authenticated inventory, private photo storage, sales, manual publication and removal confirmations, and owner-scoped export and download routes.
- Manual preparation covers seven marketplaces. Eligible accounts can use official eBay, Depop, and Poshmark seller templates. The connector framework requires explicit per-provider approval, credentials, and live acceptance before use.

## Stack and architecture

Created with create-next-app. Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase Auth, Postgres, and Storage. A master inventory item owns marketplace-specific listing rows. The application distinguishes seller declarations from provider-confirmed outcomes. The browser-local demo has a separate data store. The private workspace uses ownership checks, row-level security, and private storage. Connector credentials stay server-side and encrypted.

## Run locally

```sh
npm ci
RACKRELAY_PORTFOLIO_ONLY=1 npm run dev
```

Open [localhost:3000](http://localhost:3000). The portfolio mode runs without Supabase or marketplace credentials. For private development, follow the [backend setup](docs/BACKEND_SETUP.md) and review the [release restrictions](docs/FINAL_RELEASE_REPORT.md).

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

See [public-launch configuration and seller acceptance](docs/PUBLIC_LAUNCH.md) for the account and import checks. See the [release report](docs/FINAL_RELEASE_REPORT.md) for the browser and database checks, licensing, verification limits, and deployment steps. The [assisted listing guide](docs/MARKETPLACE_ASSISTED_LISTING.md) covers seller eligibility and template constraints.
