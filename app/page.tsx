import type { Metadata } from "next";
import { Workspace } from "@/components/desk/workspace";
import { brand } from "@/lib/brand";
import { portfolioOnly } from "@/lib/release";

export const metadata: Metadata = {
  title: { absolute: `${brand.name} | Inventory for fashion resale` },
  other: { "page-type": "software", "site-kind": "software" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { siteName: brand.name, title: `${brand.name} | Inventory for fashion resale`, description: brand.description, url: "/" },
  twitter: { card: "summary_large_image", title: brand.name, description: brand.description, images: ["/opengraph-image.png"] },
};

export default function Home() {
  return <Workspace accounts={!portfolioOnly()}/>;
}
