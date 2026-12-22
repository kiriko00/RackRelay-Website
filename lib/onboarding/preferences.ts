import { marketplaces } from "../listing/config";
import type { MarketplaceId } from "../listing/types";
export function readPreferences(raw:string|undefined,owner:string):MarketplaceId[] {
  try {const parsed=JSON.parse(decodeURIComponent(raw??""));if(parsed.owner!==owner||!Array.isArray(parsed.marketplaces))return [];return marketplaces.filter(m=>parsed.marketplaces.includes(m.id)).map(m=>m.id);}catch{return [];}
}
