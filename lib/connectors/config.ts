import type { ConnectorMetadata } from "./types";
import type { Marketplace } from "../supabase/database.types";
export { assistedCapabilities, assistedMethod } from "../assisted/capabilities";

// Official contracts reviewed 2026-11-23. Implementation != granted access.
const planned = ["connect", "create", "update", "delist", "status", "sales"] as const;
export const connectorMetadata: Record<Marketplace, ConnectorMetadata> = {
  ebay: { marketplace: "ebay", availability: "Available", priority: true, implemented: [...planned,"webhooks"], planned:[], description: "Official Sell APIs; Sandbox first, fixed-price quantity-1 listings. Seller inventory location and business policies are required.", documentation: "https://developer.ebay.com/api-docs/sell/inventory/overview.html" },
  etsy: { marketplace: "etsy", availability: "Available", priority: true, implemented: [...planned,"webhooks"], planned:[], description: "Official Open API v3. OAuth, an eligible shop/item, shipping/processing/return policies and appropriate app access are required.", documentation: "https://developers.etsy.com/documentation/" },
  depop: { marketplace: "depop", availability: "Partner access required", priority: false, implemented:[...planned,"webhooks"], planned:[], description: "Official Selling API. Provisioned partner OAuth credentials are required. No provider requests are made when configuration is absent.", documentation: "https://partnerapi.depop.com/api-docs/concepts/authentication/" },
  vinted: { marketplace: "vinted", availability: "Restricted", priority: false, implemented:[...planned,"webhooks","ontology"], planned:[], description: "Official HMAC-authenticated Pro API for allowlisted businesses. Asynchronous listing/deletion results require confirmation. EUR/GBP prices must be explicit.", documentation: "https://pro-docs.svc.vinted.com/" },
  poshmark: { marketplace: "poshmark", availability: "Unsupported", priority: false, implemented: [], planned: [], description: "No supported official connector is implemented in Crosslisting. No scraping or password-based automation will be used." },
  grailed: { marketplace: "grailed", availability: "Unsupported", priority: false, implemented: [], planned: [], description: "No supported official connector is implemented in Crosslisting. Official authorization is a prerequisite for future support." },
  facebook_marketplace: { marketplace: "facebook_marketplace", availability: "Partner access required", priority: false, implemented:["connect","create","update","delist","status"], planned:[], description: "Official Marketplace Partner Seller/Item APIs, not Content Library. Requires partner-approved catalog/seller access. Feed acceptance does not prove Marketplace distribution.", documentation: "https://developers.facebook.com/docs/marketplace/partnerships/itemAPI/" },
};
export const connectorOrder: Marketplace[] = ["ebay", "etsy", "depop", "vinted", "poshmark", "facebook_marketplace", "grailed"];
