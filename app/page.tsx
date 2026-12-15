import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { ListingStory } from "@/components/public/workspace-preview";
import { brand } from "@/lib/brand";
import { seedDemo } from "@/lib/demo/model";
import { portfolioOnly, registrationEnabled } from "@/lib/release";

export const metadata: Metadata = {
  title: { absolute: `${brand.name} | Inventory for fashion resale` },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { siteName: brand.name, title: `${brand.name} | Inventory for fashion resale`, description: brand.description, url: "/" },
  twitter: { card: "summary_large_image", title: brand.name, description: brand.description, images: ["/opengraph-image.png"] },
};

export default function LandingPage() {
  const jacket = seedDemo().items.find((item) => item.id === "denim")!;
  const access = registrationEnabled()
    ? { href: "/sign-up", label: "Get started" }
    : portfolioOnly() ? { href: "/demo", label: "Explore demo" } : { href: "/sign-in", label: "Sign in" };
  return (
    <div className="editorial-site">
      <a className="skip-link" href="#public-content">Skip to content</a>
      <header className="public-header public-wrap">
        <Brand/>
        <nav className="public-actions" aria-label="Product">
          <a href="#listing-story" className="public-index-link">How it works</a>
          {!portfolioOnly() && <Link href="/sign-in" className="public-sign-in">Sign in</Link>}
          {access.href !== "/sign-in" && <Link href={access.href} className="public-account">{access.label} <span aria-hidden="true">↗</span></Link>}
        </nav>
      </header>
      <main id="public-content">
        <ListingStory item={{ title: jacket.title, description: jacket.description ?? "", price: jacket.default_price ?? 85, size: jacket.size ?? "M", sku: jacket.sku ?? "", photo: jacket.photos[0].url! }} access={access}/>
        <section className="release-ledger public-wrap" aria-labelledby="after-sale">
          <h2 id="after-sale">The work after<br/>the sale, sorted.</h2>
          <div>
            <p>Record where an item sold and see which listings still need to come down. The sale and its removal tasks stay with the original inventory record.</p>
            <Link href="/demo/sales" className="public-text-action">See what happens after a sale <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      </main>
      <footer className="release-footer">
        <div className="public-wrap">
          <Brand/>
          <nav aria-label="Footer">
            {!portfolioOnly() && <Link href="/demo">Explore demo</Link>}
            <Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><a href="/demo/README.md">Photo credits</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
