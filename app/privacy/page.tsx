import type { Metadata } from "next";
import {
  captchaSiteKey,
  portfolioOnly,
  publicSupportEmail,
} from "@/lib/release";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How Rackrelay handles local inventory and private workspace information.",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy and data"
      contact={publicSupportEmail()}
      sections={[
        [
          "Browser inventory",
          "In the browser workspace, items, photos, listing variations, confirmations and sales stay in this browser’s site storage until you delete them or the browser clears them. Anyone with access to this browser profile can see them. Browser storage can be lost. Keep private backups and remove copies you no longer need. Template column preferences may also be saved locally.",
        ],
        [
          "Sharing your data",
          "Copying sends the selected text to your clipboard. Downloads save files on your device. Choosing Share sends the selected files and listing text to the app you choose. Import to account copies the drafts you select, including their photos, to your signed-in Supabase account. Local and cloud inventories do not sync automatically.",
        ],
        ...(portfolioOnly()
          ? [
              [
                "Preview only",
                "The demo stores sample inventory, photos you choose to add, edits, and simulated activity in this browser. Reset Demo restores the fictional inventory. Clearing site data removes the browser’s saved demo state. Use fictional information and non-sensitive photos.",
              ] as [string, string],
            ]
          : []),
        [
          "Hosting and third parties",
          "The public site is hosted on Vercel, which may process request information as part of hosting and security operations. The homepage uses sample photos. Prices you try there disappear when you reload the page. Following a marketplace link takes you to a third party under its own policies.",
        ],
        [
          "Private accounts and inventory",
          "Supabase handles account email, password authentication, and session cookies. Supabase also stores inventory, edits, marketplace overrides, and sales. Inventory photos are stored privately and displayed through time-limited links. Onboarding preferences may be stored in the browser.",
        ],
        ...(captchaSiteKey()
          ? [
              [
                "Account emails",
                "We use Brevo to send confirmation and password reset codes. The email service processes the delivery address, message content and delivery activity. It may record opens. Never share these codes in a data request.",
              ] as [string, string],
            ]
          : []),
        ...(captchaSiteKey()
          ? [
              [
                "Abuse protection",
                "Cloudflare Turnstile helps protect account forms. It receives browser and network information to evaluate requests.",
              ] as [string, string],
            ]
          : []),
        [
          "Marketplace information",
          "Private workspace users can record external listing URLs and their own publication or removal confirmations. When an authorized integration is enabled, credentials are encrypted server-side and requested provider operations may send listing data and photos to the applicable marketplace.",
        ],
        [
          "Access, removal, and retention",
          "You can edit, archive, and delete individual inventory items. Removal tasks and photo cleanup may need to be resolved before an item can be deleted. Sign in and open Settings, then Private data requests, to request a copy or deletion of your cloud account or ask a question. Supabase stores your message, status and replies for you and the operator until the record or account is deleted. Requests are reviewed manually. Check the same page for replies.",
        ],
      ]}
    />
  );
}
