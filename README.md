This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Before running this backend-enabled app, follow [Backend setup](docs/BACKEND_SETUP.md)
for the owner-applied migrations, Supabase email/redirect configuration, and
private Storage requirements. For the new access-gated official integration
layer, follow [Marketplace integrations](docs/MARKETPLACE_INTEGRATIONS.md) before
configuring credentials or publishing. No provider is automatically connected.
For inventory editing, archive/delete, manual sales, and the connector foundation,
also apply the separately reviewed migration in
[Inventory lifecycle](docs/INVENTORY_LIFECYCLE.md).

Then run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The dashboard lives in `app/(workspace)/page.tsx`; the route group preserves its
`/` URL while sharing an authenticated layout. Read `AGENTS.md` and relevant
`docs/` before changing features. Run `npm test`, `npm run lint`, TypeScript
validation, and a production build after meaningful changes.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
