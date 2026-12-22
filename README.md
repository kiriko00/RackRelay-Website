# Rackrelay

Rackrelay is an inventory and listing workspace for fashion resellers. It keeps the record for one physical item together even when a seller prepares different titles, descriptions, and prices for multiple marketplaces.

[Open Rackrelay](https://crosslisting-website-snowy.vercel.app) to create a listing. The browser workspace starts empty and works without an account. Use **Storage & imports** to download a backup with photos or restore it on another device.

## What works

- Add photos, save drafts, search inventory, prepare marketplace variations, copy listing fields, open the seller tools, download listing ZIPs, and track sales and removals.
- Import unsold inventory from CSV. Eligible eBay, Depop and Poshmark accounts can use their official seller templates. File creation and seller-site navigation never publish a listing.
- Existing account holders can import eligible local items as private cloud drafts. Local and account records remain independent. Public registration and automated provider operations are separate opt-ins.

See [Seller workspace](docs/SELLER_WORKSPACE.md) for storage limits, account transfers, release settings and verification.

## Stack and architecture

Created with create-next-app. Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase Auth, Postgres, and Storage. A master inventory item owns marketplace-specific listing rows. The application distinguishes seller declarations from provider-confirmed outcomes. The browser workspace uses IndexedDB. The private workspace uses ownership checks, row-level security, and private storage. Connector credentials stay server-side and encrypted.

## Run locally

```sh
npm ci
RACKRELAY_PORTFOLIO_ONLY=1 npm run dev
```

Open [localhost:3000](http://localhost:3000). This local mode disables cloud access and needs no credentials. For private development, follow the [backend setup](docs/BACKEND_SETUP.md) and review the [release restrictions](docs/SELLER_WORKSPACE.md).

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

See [public-launch configuration and seller acceptance](docs/PUBLIC_LAUNCH.md) for the account and import checks. See the [release report](docs/SELLER_WORKSPACE.md) for the browser and database checks, licensing, verification limits, and deployment steps. The [assisted listing guide](docs/MARKETPLACE_ASSISTED_LISTING.md) covers seller eligibility and template constraints.
