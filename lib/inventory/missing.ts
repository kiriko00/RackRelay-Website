import type { InventoryItem, MarketplaceListing } from "../supabase/database.types";

export function missingDestinations(item:Pick<InventoryItem,"selected_marketplaces"> & {marketplace_listings:MarketplaceListing[]}) {
  return [...new Set(item.selected_marketplaces)].flatMap(marketplace=>{
    const listing=item.marketplace_listings.find(row=>row.marketplace===marketplace)??null;
    // Internal preparation gaps do not negate a confirmed external publication.
    return !listing || !["live","sold"].includes(listing.status) ? [{marketplace,listing}] : [];
  });
}
