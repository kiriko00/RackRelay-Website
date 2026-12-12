import type { InventoryItem,ItemPhoto,MarketplaceListing } from "../supabase/database.types";
export type InventoryRecord=InventoryItem&{item_photos:ItemPhoto[];marketplace_listings:MarketplaceListing[]};
export type InventoryView=InventoryRecord&{photos:(ItemPhoto&{url:string|null})[]};
