import { normalized, type NormalizedSale, type ProviderResult } from "./contracts";
export async function independently<T,U>(values:readonly T[],run:(value:T)=>Promise<U>):Promise<{input:T;result:ProviderResult<U>}[]> {
  const results:{input:T;result:ProviderResult<U>}[]=[];
  for(const input of values) results.push({input,result:await normalized(()=>run(input))});
  return results;
}
export function matchSale<T extends {external_listing_id:string|null;provider_references:unknown}>(sale:NormalizedSale,listings:T[]):T|undefined {
  const matches=listings.filter(l=>l.external_listing_id===sale.externalId || (sale.sku && l.provider_references && typeof l.provider_references==="object" && "sku" in l.provider_references && l.provider_references.sku===sale.sku));
  return matches.length===1?matches[0]:undefined;
}
export function validateNormalizedSale(sale:NormalizedSale) {
  return Boolean(sale.eventId && sale.eventId.length<=500 && sale.externalId && sale.quantity===1 && /^[A-Z]{3}$/.test(sale.currency) && Number.isFinite(sale.amount) && sale.amount>=0 && sale.amount<=9999999999.99 && Number.isFinite(Date.parse(sale.soldAt)) && Date.parse(sale.soldAt)<=Date.now()+300000 && Date.parse(sale.soldAt)>=Date.parse("1900-01-01"));
}
