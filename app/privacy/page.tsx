import type { Metadata } from "next";
import { captchaSiteKey, publicSupportEmail } from "@/lib/release";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Rackrelay handles demo data and private workspace information.",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return <LegalPage title="Privacy and data" contact={publicSupportEmail()} sections={[
    ["Interactive demo", "The public demo stores sample inventory, photos you choose to add, edits, and simulated activity in this browser. Reset Demo restores the fictional inventory. Clearing site data removes the browser’s saved demo state. Use fictional information and non-sensitive photos."],
    ["Hosting and third parties", "The public site is hosted on Vercel, which may process request information as part of hosting and security operations. The demo uses local assets and does not contact marketplace services. Following a marketplace link takes you to a third party under its own policies."],
    ["Private accounts and inventory", "Supabase handles account email, password authentication, and session cookies. Supabase also stores inventory, edits, marketplace overrides, and sales. Inventory photos are stored privately and displayed through time-limited links. Onboarding preferences may be stored in the browser."],
    ...(captchaSiteKey() ? [["Abuse protection", "Cloudflare Turnstile helps protect account forms. It receives browser and network information to evaluate requests."] as [string, string]] : []),
    ["Marketplace information", "Private workspace users can record external listing URLs and their own publication or removal confirmations. When an authorized integration is enabled, credentials are encrypted server-side and requested provider operations may send listing data and photos to the applicable marketplace."],
    ["Access, removal, and retention", "Private users can edit, archive, and delete individual inventory items. Removal tasks and photo cleanup may need to be resolved before an item can be deleted. Account-wide data requests are handled by the operator when a contact address is listed below."],
  ]}/>;
}
