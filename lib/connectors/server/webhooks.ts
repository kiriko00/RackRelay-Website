import "server-only";
import { digest } from "../security";
import { record,id,ProviderFailure,type Provider } from "../contracts";
import { appOrigin, requireConfiguration } from "./configuration";
import { marketplaceDatabase } from "./database";
import { loadConnection } from "./connections";
import { drainDelisting,operateListing,syncProvider,syncOrder } from "./operations";
import { authorizeMarketplaceWebhook,requireMarketplaceActor } from "./authorization";

export function ebayChallenge(connectionId:string,challenge:string) {
  requireConfiguration("ebay");
  if(!process.env.EBAY_WEBHOOK_VERIFICATION_TOKEN||challenge.length>500)throw new ProviderFailure("challenge","eBay endpoint verification is not configured");
  const url=`${appOrigin()}/api/marketplaces/webhooks/ebay/${connectionId}`;
  return digest(challenge+process.env.EBAY_WEBHOOK_VERIFICATION_TOKEN+url);
}
export async function handleWebhook(provider:Provider,connectionId:string,raw:string,headers:Headers) {
  const actor=await authorizeMarketplaceWebhook({provider,connectionId,raw,headers});
  const owner=await requireMarketplaceActor(actor,"sync",provider);
  const db=marketplaceDatabase();
  const row={id:connectionId,user_id:owner};
  const payload=record(JSON.parse(raw)),c=await loadConnection(actor,provider);
  // Never fetch a resource_url supplied by a webhook. Fetch our fixed official
  // order endpoint with the stored tenant authorization instead (SSRF safe).
  if(provider==="ebay") {
    if(record(payload.metadata).topic!=="ORDER_CONFIRMATION")return {ignored:true};
  }
  const eventKey=`hook:${provider==="depop"?[payload.id,payload.event_type,payload.created_at].join(":"):provider==="etsy"?headers.get("webhook-id"):provider==="ebay"?record(payload.notification).notificationId:digest(raw)}`;
  const logged=await db.from("marketplace_events").upsert({user_id:row.user_id,connection_id:row.id,event_key:eventKey,status:"received"},{onConflict:"connection_id,event_key",ignoreDuplicates:true});
  if(logged.error)throw new ProviderFailure("webhook_storage","Webhook receipt could not be stored");
  const previous=await db.from("marketplace_events").select("status").eq("connection_id",row.id).eq("event_key",eventKey).single();
  if(previous.error)throw new ProviderFailure("webhook_storage","Webhook receipt unavailable");
  if(previous.data.status==="processed"){await drainDelisting(actor);return {duplicate:true};}
  if(provider==="vinted"&&payload.event_type==="ITEM_SOLD") {
    const match=await db.from("marketplace_listings").select("id,item_id").eq("connection_id",row.id).eq("external_listing_id",id(record(payload.event_data).item_id)).maybeSingle();
    if(match.error)throw new ProviderFailure("webhook_storage","Could not match verified Vinted sale");
    if(match.data) {
      // The signed event is authoritative that it SOLD, but contains no price.
      // Stop selling now and delist peers; never invent a financial amount.
      const pending=await db.rpc("record_pending_marketplace_sale",{p_connection:row.id,p_listing:match.data.id});
      if(pending.error)throw new ProviderFailure("pending_sale","Could not record the verified sold state; retry delivery");
      await drainDelisting(actor,match.data.item_id);
    }
  }
  if(provider==="vinted"&&payload.event_type!=="ITEM_SOLD") {
    const event=record(payload.event_data),itemId=id(event.item_id);
    const listing=await db.from("marketplace_listings").select("id").eq("connection_id",row.id).eq("external_listing_id",itemId).maybeSingle();
    if(listing.error)throw new ProviderFailure("webhook_storage","Could not match Vinted event");
    if(listing.data)await operateListing(actor,listing.data.id,"status");
  } else if((provider==="etsy"&&payload.event_type!=="order.paid")||(provider==="depop"&&payload.event_type!=="v1:order.new"))return {ignored:true};
  else {
    if(provider==="etsy") {
      const resource=new URL(id(payload.resource_url));
      const expected=`/v3/application/shops/${c.metadata.shopId}/receipts/`;
      if(resource.origin!=="https://api.etsy.com"||!resource.pathname.startsWith(expected)||!/^\d+$/.test(resource.pathname.slice(expected.length)))throw new ProviderFailure("webhook_resource","Unexpected Etsy receipt resource");
      await syncOrder(actor,provider,resource.pathname.slice(expected.length));
    }else if(provider==="ebay")await syncOrder(actor,provider,id(record(record(record(payload.notification).data).order).orderId));
    else if(provider==="depop")await syncOrder(actor,provider,id(record(payload.data).purchase_id));
    else {
      const synced=await syncProvider(actor,provider);
      if(synced.more)throw new ProviderFailure("sync_incomplete","More order pages remain; event will be retried.",true);
    }
    if(provider==="vinted") {
      const listing=await db.from("marketplace_listings").select("id,item_id").eq("connection_id",row.id).eq("external_listing_id",id(record(payload.event_data).item_id)).maybeSingle();
      if(listing.error)throw new ProviderFailure("order_pending","Vinted sold event is waiting for order details.",true);
      if(listing.data){const sale=await db.from("sales").select("id").eq("marketplace_listing_id",listing.data.id).eq("source_connection_id",row.id).maybeSingle();if(sale.error||!sale.data)throw new ProviderFailure("order_pending","Sold state is recorded, but the financial sale still awaits Vinted order details. Retry sync.",true);}
    }
  }
  const processed=await db.from("marketplace_events").update({status:"processed",updated_at:new Date().toISOString()}).eq("connection_id",row.id).eq("event_key",eventKey);
  if(processed.error)throw new ProviderFailure("webhook_storage","Webhook completion could not be stored");
  return {processed:true};
}
