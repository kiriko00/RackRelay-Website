import type { Marketplace } from "../supabase/database.types";
export interface InventoryFilters {q:string;category:string;marketplace:Marketplace|"";sort:"newest"|"updated"|"title"|"price-asc"|"price-desc"}
export function inventoryFilters(input:Record<string,unknown>):InventoryFilters {
  const providers=["ebay","depop","vinted","etsy","poshmark","grailed","facebook_marketplace"];
  const text=(key:string)=>typeof input[key]==="string"?input[key] as string:"";
  return {q:text("q").replace(/[^\p{L}\p{N}\s-]/gu,"").trim().slice(0,100),category:["clothing","footwear","bags","jewelry","accessories"].includes(text("category"))?text("category"):"",marketplace:providers.includes(text("marketplace"))?text("marketplace") as Marketplace:"",sort:["updated","title","price-asc","price-desc"].includes(text("sort"))?text("sort") as InventoryFilters["sort"]:"newest"};
}
