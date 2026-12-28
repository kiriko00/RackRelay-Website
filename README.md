# Rackrelay

I built Rackrelay to solve a problem that comes up when you list the same item on multiple marketplaces. If a jacket sells on eBay, you still have to remember where else you listed it and take those listings down.

[Open Rackrelay](https://crosslisting-website-snowy.vercel.app) · [Create an account](https://crosslisting-website-snowy.vercel.app/sign-up) · [Use it without an account](https://crosslisting-website-snowy.vercel.app/local)

[![The Rackrelay homepage showing a denim jacket with an $86 eBay price tag](docs/screenshots/rackrelay.jpg)](https://crosslisting-website-snowy.vercel.app)

## How it works

1. Add an item with its photos, measurements, condition and asking price.
2. Choose where you want to list it. You can ask $86 on eBay and $95 on Depop without changing the original price.
3. Copy the details and download the photos. Once you post the listing on the marketplace, save the link in Rackrelay.
4. When the item sells, record the sale. Rackrelay shows you which listings are still up so you can take them down and confirm each removal.

I added support for preparing listings for eBay, Depop, Vinted, Poshmark, Etsy, Grailed and Facebook Marketplace. Eligible sellers can also use their own eBay, Depop or Poshmark templates for bulk uploads. Publishing and removal are manual.

## Where your inventory is saved

Create an account and enter the eight-digit code sent to your email. You can then access your inventory and photos from any device.

You can also keep everything in one browser without signing up. Download a backup under **Storage & imports** before clearing your browser data. If you decide to create an account later, use **Inventory → Import from browser** on that device. This copies eligible drafts once. Future edits stay in the workspace where you made them.

## How I built it

I started with create-next-app and used the Next.js App Router, React, TypeScript and Tailwind CSS. The main decision was to keep the physical item separate from the listings. A sale belongs to the item, while each listing has its own title, description, price and status.

I used Supabase Auth, Postgres and private Storage for accounts, inventory and photos. The server checks ownership, and row-level security limits what each account can access. The browser workspace uses IndexedDB. Brevo delivers confirmation and reset codes, and Cloudflare Turnstile protects account forms.

## Run locally

```sh
npm ci
RACKRELAY_PORTFOLIO_ONLY=1 npm run dev
```

Open [localhost:3000](http://localhost:3000). This runs the browser workspace without credentials. To work on accounts, follow the [backend setup](docs/BACKEND_SETUP.md) and [registration guide](docs/PUBLIC_LAUNCH.md).

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

The [seller workspace guide](docs/SELLER_WORKSPACE.md) covers data transfers and the two-account tests. The [listing guide](docs/MARKETPLACE_ASSISTED_LISTING.md) explains seller templates and eligibility. [Photo credits](public/demo/README.md)
