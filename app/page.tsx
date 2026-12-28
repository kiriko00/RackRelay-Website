import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { LegacyLinks } from "@/components/home/legacy-links";
import { Rack } from "@/components/home/rack";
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
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <path d="M3 12h17m-7-7 7 7-7 7" />
      </svg>
    </Link>
  );
  return (
    <div className="home">
      <LegacyLinks />
      <a href="#home-content" className="skip-link">
        Skip to content
      </a>
      <main id="home-content">
        <Rack
          signup={signup}
          action={action}
          header={
            <header className="home-nav">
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
          }
        />
        <section className="home-questions" id="questions">
          <h2>Before you list</h2>
          <div>
            <details>
              <summary>Do I need an account?</summary>
              <p>
                You can{" "}
                <Link href="/local" prefetch={false}>
                  use Rackrelay in this browser
                </Link>{" "}
                without signing up. Those items stay in this browser on this
                device. Download a backup before clearing your browser data.
              </p>
            </details>
            {accounts && (
              <details>
                <summary>Can I switch devices?</summary>
                <p>
                  {signup
                    ? "Yes. Create an account, confirm your email and sign in on your other device."
                    : "Existing sellers can sign in on another device. Registration is currently closed."}{" "}
                  If you started in your browser, open Inventory on the original
                  device and choose Import from browser to copy eligible drafts.
                  The two copies stay separate.
                </p>
              </details>
            )}
            <details>
              <summary>Who publishes the listing?</summary>
              <p>
                You do. Copy the details and download your photos, or fill a
                supported seller template. Post on the marketplace, then save
                the link in {brand.name} so you can find it later.
              </p>
            </details>
            <details>
              <summary>What if I sell something in person?</summary>
              <p>
                Record the sale under Other. Open Sales to see which listings
                you still need to take down. Remove them on each marketplace and
                mark them removed here.
              </p>
            </details>
          </div>
        </section>
      </main>
      <footer className="home-footer">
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
      </footer>
    </div>
  );
}
