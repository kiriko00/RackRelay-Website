import type { Metadata } from "next";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for using the Rackrelay inventory and listing preparation service.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <LegalPage title="Terms of use" sections={[
    ["Using Rackrelay", "Rackrelay is an independent inventory and listing preparation application for resale sellers. The optional browser workspace stores your own inventory in this browser. You are responsible for keeping backups. Marketplace names identify destinations and do not imply endorsement."],
    ["Seller responsibilities", "Use photos and listing content you have permission to share. Before using prepared information on a marketplace, check its accuracy, eligibility, policies, and current import guidance. You remain responsible for listings and sales on those services."],
    ["Publication and removal", "Prepared fields and downloads help you fill out a listing. External publication and removal are separate actions. Seller confirmations record your declarations. A provider confirmation requires a separate authorized integration. Check the marketplace directly when a sale may leave another listing available."],
    ["Availability", "Marketplace acceptance and synchronization depend on the destination and seller account. Keep your own inventory records and verify publication and removal with each marketplace."],
  ]}/>;
}
