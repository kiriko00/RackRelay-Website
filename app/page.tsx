import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import Image from "next/image";
import Link from "next/link";
import { MarketGuide } from "@/components/home/market-guide";
import { LegacyLinks } from "@/components/home/legacy-links";
import { brand } from "@/lib/brand";
import { portfolioOnly, registrationEnabled } from "@/lib/release";
import "./home.css";

export const metadata: Metadata = {
  title: { absolute: `${brand.name} | Inventory for fashion resale` },
  other: { "page-type": "software", "site-kind": "software" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    siteName: brand.name,
    title: `${brand.name} | Inventory for fashion resale`,
    description: brand.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: brand.name,
    description: brand.description,
    images: ["/opengraph-image.png"],
  },
};

export default function Home() {
  const accounts = !portfolioOnly();
  const signup = registrationEnabled();
  const action = (
    <Link
      className="home-action"
      href={signup ? "/sign-up" : "/local"}
      prefetch={false}
    >
      {signup ? "Create account" : "Start listing"}
    </Link>
  );
  return (
    <div className="home">
      <LegacyLinks />
      <a href="#home-content" className="skip-link">
        Skip to content
      </a>
      <header className="home-wrap home-nav">
        <Brand />
        <nav aria-label="Explore Rackrelay">
          <a href="#workflow">How it works</a>
          <a href="#markets">Marketplaces</a>
          <a href="#questions">FAQ</a>
        </nav>
        <div className="home-actions">
          {accounts && (
            <Link prefetch={false} href="/sign-in">
              Sign in
            </Link>
          )}
          {action}
        </div>
      </header>
      <main id="home-content">
        <section className="home-hero" aria-label="Rackrelay for resellers">
          <Image
            src="/rack.webp"
            alt="Vintage denim, knitwear and jackets on a clothes rail"
            width={1881}
            height={836}
            unoptimized
            preload
          />
          <div className="home-wrap">
            <h1>
              One rack.
              <br />
              Seven markets.
            </h1>
            <p>Turn one set of photos into listings and track every sale.</p>
            <div className="home-actions">
              {action}
              {signup ? (
                <Link className="home-plain" href="/local" prefetch={false}>
                  Use this browser
                </Link>
              ) : (
                <a className="home-plain" href="#workflow">
                  See how it works
                </a>
              )}
            </div>
          </div>
        </section>
        <MarketGuide />
        <section className="home-process" id="workflow">
          <div className="home-wrap">
            <div>
              <h2>
                Same jacket.
                <br />
                Different prices.
              </h2>
              <p>
                Save one set of measurements and photos. Try $86 on eBay and $95
                on Depop without changing the original.
              </p>
              <p>
                Publish on each marketplace and save the links. When the jacket
                sells, see which listings to remove.
              </p>
              <Link className="home-plain" href="/local#new" prefetch={false}>
                Prepare a listing
              </Link>
            </div>
            <picture>
              <source
                media="(max-width:600px)"
                srcSet="/listing-mobile.webp"
                width={378}
                height={457}
              />
              <Image
                src="/listing-view.webp"
                alt="A denim jacket in Rackrelay with separate eBay and Depop listings and a price of 86 dollars on eBay"
                width={950}
                height={690}
                unoptimized
              />
            </picture>
          </div>
        </section>
        <section className="home-wrap home-questions" id="questions">
          <h2>Listing with {brand.name}</h2>
          <div>
            <details>
              <summary>Do I need an account?</summary>
              <p>
                No.{" "}
                <Link href="/local" prefetch={false}>
                  Open the browser workspace
                </Link>{" "}
                for device-only storage.
              </p>
            </details>
            {accounts && (
              <details>
                <summary>Can I switch devices?</summary>
                <p>
                  {signup
                    ? "Create an account and confirm your email. "
                    : "Registration is currently closed. "}
                  Sign in on both devices. Import local drafts from Inventory.
                </p>
              </details>
            )}
            <details>
              <summary>Who publishes each listing?</summary>
              <p>
                You publish. Rackrelay prepares text, photos and supported
                upload files.
              </p>
            </details>
            <details>
              <summary>Sold in person?</summary>
              <p>Record it under Other, then remove online listings.</p>
            </details>
          </div>
        </section>
      </main>
      <footer className="home-footer">
        <div className="home-wrap">
          <div>
            <h2>What’s on your rack?</h2>
            {action}
          </div>
          <div>
            <Brand />
            <nav aria-label="Footer">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              {accounts && (
                <Link href="/sign-in" prefetch={false}>
                  Sign in
                </Link>
              )}
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
