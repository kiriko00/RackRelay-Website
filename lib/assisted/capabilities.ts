import type { Marketplace } from "../supabase/database.types";

export type ImportMarketplace = "ebay" | "depop" | "poshmark";
export type AssistedMethod = "api" | "prefilled-link" | "file-import" | "manual" | "unavailable";
export interface AssistedCapability {
  apiPublishing: boolean;
  prefilledLink: false;
  fileImport: boolean;
  eligibility: string;
  instructions: string;
  sellerUrl: string;
  documentation: string;
}

// Only documented seller tools. These links carry no inventory information.
export const assistedCapabilities: Record<Marketplace, AssistedCapability> = {
  ebay: { apiPublishing: true, prefilledLink: false, fileImport: true, eligibility: "Seller Hub Reports access", instructions: "Get a Create drafts CSV template in Seller Hub Reports. Upload the completed file, then add photos and finish the drafts on eBay.", sellerUrl: "https://www.ebay.com/sh/reports/uploads", documentation: "https://www.ebay.com/help/selling/ebay-tools/file-exchange?id=4096" },
  depop: { apiPublishing: true, prefilledLink: false, fileImport: true, eligibility: "CSV upload tool visible in your Selling Hub", instructions: "In Selling Hub → Bulk Listing, download the Google Sheet template and save its import sheet as CSV. Import drafts, add photos and review before posting.", sellerUrl: "https://www.depop.com/sellinghub/", documentation: "https://depophelp.zendesk.com/hc/en-gb/articles/8608273715217-Listing-on-web" },
  poshmark: { apiPublishing: false, prefilledLink: false, fileImport: true, eligibility: "Posh Ambassador or Brand Partner with Bulk Upload access", instructions: "Use your official Bulk Upload template. Online Cloud + Draft lets you add private photos later. Photos on Your Computer uses a separate photo ZIP and can publish immediately.", sellerUrl: "https://poshmark.com/create-listing", documentation: "https://support.poshmark.com/s/article/Bulk-Upload-Templates?language=en_US" },
  etsy: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Eligible shop and goods", instructions: "Copy prepared fields and upload photos in Shop Manager. Etsy supports copying existing listings, not bulk creation from CSV.", sellerUrl: "https://www.etsy.com/your/shops/me/listings/create", documentation: "https://help.etsy.com/hc/en-us/articles/360000337307-Can-I-Create-or-Edit-Multiple-Listings-at-Once" },
  vinted: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Selling permitted in your market", instructions: "Copy prepared fields into the listing form and upload your ordered photos. Set an explicit supported regional price; no currency conversion is performed.", sellerUrl: "https://www.vinted.com/items/new", documentation: "https://www.vinted.com/terms-and-conditions" },
  grailed: { apiPublishing: false, prefilledLink: false, fileImport: false, eligibility: "Seller account and payment setup", instructions: "Choose Sell, copy the prepared fields and upload ordered photos. Grailed may review the listing before making it available.", sellerUrl: "https://www.grailed.com/sell", documentation: "https://support.grailed.com/hc/en-us/articles/30282427510797-How-do-I-sell-an-item" },
  facebook_marketplace: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Marketplace access in your account and region", instructions: "Create an item listing, paste fields and upload photos. A spreadsheet tool is reported for some accounts; its official help/template could not be verified here, so Crosslisting does not export that format yet. Business catalogs are a separate workflow.", sellerUrl: "https://www.facebook.com/marketplace/create/item", documentation: "https://www.facebook.com/help/1943158472539049" },
};

export function isImportMarketplace(value: unknown): value is ImportMarketplace {
  return value === "ebay" || value === "depop" || value === "poshmark";
}

export function assistedMethod(provider: Marketplace, access: { apiReady?: boolean; importEligible?: boolean; templateReady?: boolean; unavailable?: boolean } = {}): { method: AssistedMethod; setupRequired: boolean } {
  if (access.unavailable) return { method: "unavailable", setupRequired: false };
  if (access.apiReady && assistedCapabilities[provider].apiPublishing) return { method: "api", setupRequired: false };
  if (assistedCapabilities[provider].fileImport && access.importEligible) return { method: "file-import", setupRequired: !access.templateReady };
  return { method: "manual", setupRequired: false };
}
