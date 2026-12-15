import "server-only";
import type { Provider } from "../contracts";
import { ProviderFailure } from "../contracts";

export const providers:Provider[]=["ebay","etsy","depop","vinted","facebook_marketplace"];
export function isProvider(value:string):value is Provider {return providers.includes(value as Provider);}
export function environment(p:Provider) {
  const value=p==="ebay"?(process.env.EBAY_ENV||"sandbox"):p==="depop"?(process.env.DEPOP_ENV||"production"):p==="vinted"?(process.env.VINTED_ENV||"sandbox"):"production";
  const allowed=p==="ebay"||p==="vinted"?["sandbox","production"]:p==="depop"?["staging","production"]:["production"];
  if(!allowed.includes(value))throw new ProviderFailure("environment","Invalid provider environment configuration.");
  return value;
}
const required:Record<Provider,string[]>={
  ebay:["EBAY_CLIENT_ID","EBAY_CLIENT_SECRET","EBAY_RUNAME"],
  etsy:["ETSY_KEYSTRING","ETSY_SHARED_SECRET","ETSY_REDIRECT_URI"],
  depop:["DEPOP_CLIENT_ID","DEPOP_CLIENT_SECRET","DEPOP_REDIRECT_URI"],
  vinted:["VINTED_ACCESS_KEY","VINTED_SIGNING_KEY","VINTED_OWNER_USER_ID"],
  facebook_marketplace:["META_ACCESS_TOKEN","META_CATALOG_ID","META_SELLER_ID","META_SELLER_NAME","META_GRAPH_VERSION","META_OWNER_USER_ID","META_PARTNER_APPROVED"],
};
export function missingConfiguration(p:Provider) {
  const missing=["MARKETPLACE_APP_ORIGIN","MARKETPLACE_TOKEN_ENCRYPTION_KEY","SUPABASE_SECRET_KEY",...required[p]].filter(name=>!process.env[name]?.trim());
  const approved = new Set(process.env.RACKRELAY_APPROVED_PROVIDERS?.split(",").map(value => value.trim()));
  if (!approved.has(p)) missing.push("Explicit provider release approval");
  if(process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY&&!/^[a-f\d]{64}$/i.test(process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY))missing.push("MARKETPLACE_TOKEN_ENCRYPTION_KEY (32-byte hex)");
  try {environment(p);}catch{missing.push("Valid provider environment");}
  if(p==="facebook_marketplace"&&process.env.META_PARTNER_APPROVED!=="yes")missing.push("Explicit Meta partner approval");
  return missing;
}
export function requireConfiguration(p:Provider) {
  if(missingConfiguration(p).length)throw new ProviderFailure("configuration",p==="vinted"?"Restricted access: Vinted Pro configuration is incomplete.":p==="depop"||p==="facebook_marketplace"?"Partner access required. Configure approved server credentials first.":"Provider server configuration is incomplete. See marketplace setup documentation.");
}
export function appOrigin() {
  const origin=new URL(process.env.MARKETPLACE_APP_ORIGIN||"");
  if((origin.protocol!=="https:"&&!(origin.protocol==="http:"&&origin.hostname==="localhost"))||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash)throw new ProviderFailure("origin","Configure a trusted marketplace application origin.");
  return origin.origin;
}
export function callbackUrl(p:Provider) {
  const expected=new URL(`/api/marketplaces/${p}/callback`,appOrigin()).toString();
  const configured=p==="etsy"?process.env.ETSY_REDIRECT_URI:p==="depop"?process.env.DEPOP_REDIRECT_URI:expected;
  if(configured!==expected)throw new ProviderFailure("redirect_uri","The configured OAuth redirect must exactly match this application's callback route.");
  return expected;
}
