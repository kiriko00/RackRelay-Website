import "server-only";
import { decryptToken,verifyWebhook,verifyEtsyWebhook,verifyEbayWebhook } from "../security";
import { assertConfiguredOwner,type WebhookInput } from "../authorization";
import { strings,record,id,ProviderFailure } from "../contracts";
import { providerRequest } from "../http";
import { environment,requireConfiguration } from "./configuration";
import { marketplaceDatabase } from "./database";

const ebayKeys=new Map<string,{expires:number;key:{key:string;digest:string;algorithm:string}}>();
async function validateEbay(raw:string,header:string) {
  const parsed=record(JSON.parse(Buffer.from(header,"base64").toString("utf8"))),kid=id(parsed.kid);
  if(kid.length>200)return false;
  const env=environment("ebay"),cacheKey=`${env}:${kid}`;
  let cached=ebayKeys.get(cacheKey);
  if(!cached||cached.expires<Date.now()) {
    const base=env==="sandbox"?"https://api.sandbox.ebay.com":"https://api.ebay.com";
    const token=await providerRequest(fetch,`${base}/identity/v1/oauth2/token`,{method:"POST",headers:{Authorization:`Basic ${Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString("base64")}`,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",scope:"https://api.ebay.com/oauth/api_scope"})});
    const value=await providerRequest(fetch,`${base}/commerce/notification/v1/public_key/${encodeURIComponent(kid)}`,{method:"GET",headers:{Authorization:`Bearer ${id(token.access_token)}`}});
    cached={expires:Date.now()+3600000,key:{key:id(value.key),digest:id(value.digest),algorithm:id(value.algorithm)}};
    if(ebayKeys.size>50)ebayKeys.clear();ebayKeys.set(cacheKey,cached);
  }
  return verifyEbayWebhook(raw,header,cached.key);
}

export async function verifyIncomingWebhook({provider,connectionId,raw,headers}:WebhookInput) {
  requireConfiguration(provider);
  if(provider==="facebook_marketplace")throw new ProviderFailure("invalid_signature","No Meta seller webhook is supported.");
  // Signature verification needs the exact connection's key. This bootstrap
  // query is read-only, fully scoped, and cannot return credentials to a route.
  const {data:row,error}=await marketplaceDatabase().from("marketplace_connections").select().eq("id",connectionId).eq("marketplace",provider).eq("environment",environment(provider)).in("connection_status",["connected","setup_required"]).maybeSingle();
  if(error||!row)throw new ProviderFailure("webhook_connection","Webhook connection unavailable");
  assertConfiguredOwner(provider,row.user_id,{vinted:process.env.VINTED_OWNER_USER_ID,meta:process.env.META_OWNER_USER_ID});
  const secret=row.encrypted_webhook_secret?decryptToken(row.encrypted_webhook_secret,process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY!,`${row.id}:${row.user_id}:${provider}:${row.environment}:webhook`):null;
  let valid=false;
  if(provider==="vinted"&&secret){const parts=new Map((headers.get("X-Vpi-Webhook-Hmac-Sha256")||"").split(",").map(part=>part.split("=") as [string,string]));valid=verifyWebhook(raw,parts.get("t")||null,parts.get("v1")||null,secret);}
  if(provider==="depop"&&secret)valid=verifyWebhook(raw,headers.get("X-Depop-Timestamp"),headers.get("X-Depop-Signature"),secret);
  if(provider==="etsy"&&process.env.ETSY_WEBHOOK_SECRET)valid=verifyEtsyWebhook(raw,headers,process.env.ETSY_WEBHOOK_SECRET);
  if(provider==="ebay"&&headers.get("X-EBAY-SIGNATURE"))valid=await validateEbay(raw,headers.get("X-EBAY-SIGNATURE")!);
  if(!valid)throw new ProviderFailure("invalid_signature","Webhook signature could not be verified");
  const payload=record(JSON.parse(raw)),metadata=strings(row.metadata);
  // Check the signed tenant BEFORE loading/refreshing any seller access token.
  if(provider==="etsy"&&(!metadata.shopId||String(payload.shop_id)!==metadata.shopId))throw new ProviderFailure("webhook_account","Webhook shop mismatch");
  if(provider==="ebay"&&(!metadata.accountId||record(record(record(payload.notification).data).user).userId!==metadata.accountId))throw new ProviderFailure("webhook_account","Webhook seller mismatch");
  return {ownerId:row.user_id,provider,connectionId:row.id};
}
