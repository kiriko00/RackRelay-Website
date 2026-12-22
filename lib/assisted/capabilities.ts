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
  manual: { url: string; label: string; instructions: string };
}

// Only documented seller tools. These links carry no inventory information.
export const assistedCapabilities: Record<Marketplace, AssistedCapability> = {
  ebay: { apiPublishing: true, prefilledLink: false, fileImport: true, eligibility: "Seller Hub Reports access", instructions: "Get a Create drafts CSV template in Seller Hub Reports. Upload the completed file, then add photos and finish the drafts on eBay.", sellerUrl: "https://www.ebay.com/sh/reports/uploads", documentation: "https://www.ebay.com/help/selling/ebay-tools/file-exchange?id=4096", manual: { url: "https://www.ebay.com/sl/sell", label: "Open listing form", instructions: "Sign in, choose Create listing, then set category, item specifics, shipping and return policies." } },
  depop: { apiPublishing: true, prefilledLink: false, fileImport: true, eligibility: "CSV upload tool visible in your Selling Hub", instructions: "In Selling Hub → Bulk Listing, download the Google Sheet template and save its import sheet as CSV. Import drafts, add photos and review before posting.", sellerUrl: "https://www.depop.com/sellinghub/", documentation: "https://depophelp.zendesk.com/hc/en-gb/articles/8608273715217-Listing-on-web", manual: { url: "https://www.depop.com/sellinghub/", label: "Open Selling Hub", instructions: "Sign in, open Drafts and choose Add draft. Add the photos and set the category, size and shipping." } },
  poshmark: { apiPublishing: false, prefilledLink: false, fileImport: true, eligibility: "Posh Ambassador or Brand Partner with Bulk Upload access", instructions: "Use your official Bulk Upload template. Online Cloud + Draft lets you add private photos later. Photos on Your Computer uses a separate photo ZIP and can publish immediately.", sellerUrl: "https://poshmark.com/create-listing", documentation: "https://support.poshmark.com/s/article/Bulk-Upload-Templates?language=en_US", manual: { url: "https://poshmark.com/create-listing", label: "Open listing form", instructions: "Sign in, add the covershot and photos, then select the department, category, size and condition." } },
  etsy: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Eligible shop and goods", instructions: "Copy prepared fields and upload photos in Shop Manager. Etsy supports copying existing listings, not bulk creation from CSV.", sellerUrl: "https://www.etsy.com/your/shops/me/tools/listings", documentation: "https://help.etsy.com/hc/en-us/articles/360000337307-Can-I-Create-or-Edit-Multiple-Listings-at-Once", manual: { url: "https://www.etsy.com/your/shops/me/tools/listings", label: "Open Etsy Listings", instructions: "In Shop Manager choose Add a listing. Check item eligibility and set category, shipping and processing details." } },
  vinted: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Selling permitted in your market", instructions: "Copy prepared fields into the listing form and upload your ordered photos. Set an explicit supported regional price; no currency conversion is performed.", sellerUrl: "https://www.vinted.com/items/new", documentation: "https://www.vinted.com/terms-and-conditions", manual: { url: "https://www.vinted.com/items/new", label: "Open listing form", instructions: "Sign in, choose the local category and condition, upload photos and check the parcel size and regional price." } },
  grailed: { apiPublishing: false, prefilledLink: false, fileImport: false, eligibility: "Seller account and payment setup", instructions: "Choose Sell, copy the prepared fields and upload ordered photos. Grailed may review the listing before making it available.", sellerUrl: "https://www.grailed.com/sell", documentation: "https://support.grailed.com/hc/en-us/articles/30282427510797-How-do-I-sell-an-item", manual: { url: "https://www.grailed.com/sell", label: "Open Grailed Sell", instructions: "Sign in, finish payment setup if required, then create a listing with designer, category, size and shipping details. Review may be required." } },
  facebook_marketplace: { apiPublishing: true, prefilledLink: false, fileImport: false, eligibility: "Marketplace access in your account and region", instructions: "Create an item listing, paste fields and upload photos. A spreadsheet tool is reported for some accounts; its official help/template could not be verified here, so Rackrelay does not export that format yet. Business catalogs are a separate workflow.", sellerUrl: "https://www.facebook.com/marketplace/create/item", documentation: "https://www.facebook.com/help/1943158472539049", manual: { url: "https://www.facebook.com/marketplace/create/item", label: "Open listing form", instructions: "Sign in to an eligible account. If Marketplace opens first, choose Create new listing, then Item for sale. Set condition, location and fulfillment." } },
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
