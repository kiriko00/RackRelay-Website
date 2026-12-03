import "server-only";
import { randomUUID } from "node:crypto";
import type { MarketplaceConnection } from "@/lib/supabase/database.types";
import { ProviderFailure,strings,type Provider,type ProviderConnection,type ProviderAdapter } from "../contracts";
import { decryptToken,encryptToken } from "../security";
import { ebayAdapter } from "../providers/ebay";
import { etsyAdapter } from "../providers/etsy";
import { depopAdapter } from "../providers/depop";
import { vintedAdapter } from "../providers/vinted";
import { metaAdapter } from "../providers/meta";
import { environment,requireConfiguration } from "./configuration";
import { marketplaceDatabase } from "./database";
import { exchangeTokens } from "./oauth";
import type { MarketplaceActor } from "../authorization";
import { requireMarketplaceActor } from "./authorization";

export function adapter(p:Provider):ProviderAdapter {
  requireConfiguration(p);
  if(p==="ebay")return ebayAdapter();
  if(p==="etsy")return etsyAdapter(`${process.env.ETSY_KEYSTRING}:${process.env.ETSY_SHARED_SECRET}`);
  if(p==="depop")return depopAdapter();
  if(p==="vinted")return vintedAdapter();
  return metaAdapter(process.env.META_GRAPH_VERSION!);
}
const context=(row:Pick<MarketplaceConnection,"id"|"user_id"|"marketplace"|"environment">,purpose:string)=>`${row.id}:${row.user_id}:${row.marketplace}:${row.environment}:${purpose}`;
const enc=(row:MarketplaceConnection,purpose:string,value:string)=>encryptToken(value,process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY!,context(row,purpose));
const dec=(row:MarketplaceConnection,purpose:string,value:string)=>decryptToken(value,process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY!,context(row,purpose));
export async function connectionRow(actor:MarketplaceActor,p:Provider) {
  const owner=await requireMarketplaceActor(actor,"read",p);
  requireConfiguration(p);
  const {data,error}=await marketplaceDatabase().from("marketplace_connections").select().eq("user_id",owner).eq("marketplace",p).eq("environment",environment(p)).maybeSingle();
  if(error)throw new ProviderFailure("connection_storage","Marketplace connection storage is unavailable. Apply the new migration first.");
  return data;
}
export async function saveConnection(actor:MarketplaceActor,p:Provider,tokens:{access:string;refresh?:string;expiresAt?:string;scopes?:string[]},metadata:Record<string,string>={}) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  requireConfiguration(p);const db=marketplaceDatabase(),previous=await connectionRow(actor,p);
  const row={...previous,id:previous?.id||randomUUID(),user_id:owner,marketplace:p,environment:environment(p)} as MarketplaceConnection;
  const savedMetadata={...strings(previous?.metadata),...metadata,...(previous?.provider_account_id?{expectedAccountId:previous.provider_account_id}:{})};
  const {error}=await db.from("marketplace_connections").upsert({id:row.id,user_id:owner,marketplace:p,environment:row.environment,connection_status:"setup_required",provider_account_id:previous?.provider_account_id||null,encrypted_access_token:enc(row,"access",tokens.access),encrypted_refresh_token:tokens.refresh?enc(row,p==="vinted"?"signing":"refresh",tokens.refresh):null,token_expires_at:tokens.expiresAt||null,scopes:tokens.scopes||[],metadata:savedMetadata,connected_at:new Date().toISOString(),refresh_lock:null,refresh_locked_at:null},{onConflict:"user_id,marketplace,environment"});
  if(error)throw new ProviderFailure("connection_save","Connection could not be saved securely.");
  return row.id;
}
export async function loadConnection(actor:MarketplaceActor,p:Provider):Promise<ProviderConnection> {
  const owner=await requireMarketplaceActor(actor,"read",p);
  let row=await connectionRow(actor,p);
  if(!row||!row.encrypted_access_token||!["connected","setup_required"].includes(row.connection_status))throw new ProviderFailure("authentication_required","Connect this marketplace before continuing.");
  if(row.token_expires_at&&Date.parse(row.token_expires_at)<Date.now()+60000&&p!=="vinted"&&p!=="facebook_marketplace") {
    const lock=randomUUID(),db=marketplaceDatabase();
    const {data:locked,error}=await db.from("marketplace_connections").update({refresh_lock:lock,refresh_locked_at:new Date().toISOString()}).eq("id",row.id).eq("user_id",owner).is("refresh_lock",null).eq("encrypted_access_token",row.encrypted_access_token).select().maybeSingle();
    if(error||!locked)throw new ProviderFailure("refresh_busy","Token refresh is in progress or requires reconnection. Retry after it completes.");
    try {
      if(!row.encrypted_refresh_token)throw new ProviderFailure("refresh_missing","Reconnect this marketplace.");
      const token=await exchangeTokens(actor,p,{refresh:dec(row,"refresh",row.encrypted_refresh_token)});
      const update=await db.from("marketplace_connections").update({encrypted_access_token:enc(row,"access",token.access),encrypted_refresh_token:token.refresh?enc(row,"refresh",token.refresh):row.encrypted_refresh_token,token_expires_at:token.expiresAt,refresh_lock:null,refresh_locked_at:null}).eq("id",row.id).eq("user_id",owner).eq("refresh_lock",lock).select().single();
      if(update.error)throw new ProviderFailure("refresh_storage","Rotated credentials could not be saved. Reconnect this marketplace.");
      row=update.data;
    } catch {
      await db.from("marketplace_connections").update({connection_status:"reauth_required"}).eq("id",row.id).eq("user_id",owner).eq("refresh_lock",lock);
      throw new ProviderFailure("reauthentication_required","Token refresh could not be completed safely. Reconnect this marketplace.");
    }
  }
  return {id:row.id,ownerId:owner,provider:p,environment:row.environment,accessToken:dec(row,"access",row.encrypted_access_token!),...(row.encrypted_refresh_token?(p==="vinted"?{signingKey:dec(row,"signing",row.encrypted_refresh_token)}:{refreshToken:dec(row,"refresh",row.encrypted_refresh_token)}):{}),metadata:strings(row.metadata)};
}
export async function setupConnection(actor:MarketplaceActor,p:Provider,settings:Record<string,string>={}) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  const db=marketplaceDatabase(),c=await loadConnection(actor,p),a=adapter(p);
  // Allowlisted nonsecret settings only. Never accept a token in metadata.
  const allowed=p==="ebay"?["merchantLocationKey","fulfillmentPolicyId","paymentPolicyId","returnPolicyId"]:[];
  c.metadata={...c.metadata,...Object.fromEntries(Object.entries(settings).filter(([k,v])=>allowed.includes(k)&&v.length<=150))};
  const metadata=a.setup?await a.setup(c):c.metadata;
  const accountId=metadata.accountId||metadata.shopId||metadata.sellerId;
  if(c.metadata.expectedAccountId&&accountId&&accountId!==c.metadata.expectedAccountId) {
    const linked=await db.from("marketplace_listings").select("id").eq("connection_id",c.id).limit(1);
    if(linked.error||linked.data.length) {
      await db.from("marketplace_connections").update({connection_status:"error",encrypted_access_token:null,encrypted_refresh_token:null}).eq("id",c.id).eq("user_id",owner);
      throw new ProviderFailure("account_mismatch","Existing listings belong to the original provider account. Reconnect that account instead of switching shops/sellers.");
    }
  }
  const ready=p==="ebay"?["merchantLocationKey","fulfillmentPolicyId","paymentPolicyId","returnPolicyId"].every(k=>metadata[k]):p==="etsy"?Boolean(metadata.shopId):p==="facebook_marketplace"?metadata.sellerReady==="yes":true;
  const {error}=await db.from("marketplace_connections").update({metadata,connection_status:ready?"connected":"setup_required",provider_account_id:accountId||null}).eq("id",c.id).eq("user_id",owner);
  if(error)throw new ProviderFailure("setup_save","Seller setup could not be saved.");
  return {state:ready?"connected":"setup_required",missing:p==="ebay"?["merchantLocationKey","fulfillmentPolicyId","paymentPolicyId","returnPolicyId"].filter(k=>!metadata[k]):[]};
}
export async function provision(actor:MarketplaceActor,p:Provider) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  requireConfiguration(p);
  if(p==="vinted") {
    if(owner!==process.env.VINTED_OWNER_USER_ID)throw new ProviderFailure("restricted","Restricted access: these Pro credentials are not assigned to your account.");
    await saveConnection(actor,p,{access:process.env.VINTED_ACCESS_KEY!,refresh:process.env.VINTED_SIGNING_KEY!});
    await adapter(p).ontology?.(await loadConnection(actor,p)); // Verify approved access, no fake connected state.
  } else if(p==="facebook_marketplace") {
    if(owner!==process.env.META_OWNER_USER_ID)throw new ProviderFailure("partner_access","Partner credentials are not assigned to your account.");
    await saveConnection(actor,p,{access:process.env.META_ACCESS_TOKEN!},{catalogId:process.env.META_CATALOG_ID!,sellerId:process.env.META_SELLER_ID!,sellerName:process.env.META_SELLER_NAME!,partnerApproved:process.env.META_PARTNER_APPROVED!});
  } else throw new ProviderFailure("oauth_required","Use the official OAuth Connect action.");
  return setupConnection(actor,p);
}
export async function disconnect(actor:MarketplaceActor,p:Provider) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  const row=await connectionRow(actor,p);if(!row)return;
  const {error}=await marketplaceDatabase().from("marketplace_connections").update({connection_status:"disconnected",encrypted_access_token:null,encrypted_refresh_token:null,encrypted_webhook_secret:null,token_expires_at:null,refresh_lock:null,refresh_locked_at:null}).eq("id",row.id).eq("user_id",owner);
  if(error)throw new ProviderFailure("disconnect","Connection removal could not be confirmed.");
}
export async function saveWebhookSecret(actor:MarketplaceActor,p:Provider,id:string,secret:string) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  const row=await connectionRow(actor,p);if(!row)throw new ProviderFailure("connection","Connection unavailable");
  const {error}=await marketplaceDatabase().from("marketplace_connections").update({encrypted_webhook_secret:enc(row,"webhook",secret),metadata:{...strings(row.metadata),webhookId:id}}).eq("id",row.id).eq("user_id",owner);
  if(error)throw new ProviderFailure("webhook_save","Webhook secret could not be saved. Disable the remote subscription before trying again.");
}
