import "server-only";
import { randomUUID } from "node:crypto";
import { type Json, type MarketplaceListing } from "@/lib/supabase/database.types";
import { PHOTO_BUCKET } from "@/lib/listing/submission";
import { ProviderFailure,strings,record,type Provider,type EffectiveProduct,type ExternalListing } from "../contracts";
import { adapter,loadConnection } from "./connections";
import { environment,isProvider } from "./configuration";
import { marketplaceDatabase } from "./database";
import { independently,matchSale,validateNormalizedSale } from "../orchestration";
import type { MarketplaceActor } from "../authorization";
import { requireMarketplaceActor } from "./authorization";
import { ownedPhotoPath } from "../security";

type Action="publish"|"update"|"delist"|"status";
export async function ownedProduct(actor:MarketplaceActor,listingId:string,media=false):Promise<EffectiveProduct> {
  const owner=await requireMarketplaceActor(actor);
  const db=marketplaceDatabase();
  const {data:listing,error}=await db.from("marketplace_listings").select("*,inventory_items!inner(*),item_id").eq("id",listingId).eq("inventory_items.user_id",owner).single();
  if(error||!listing)throw new ProviderFailure("ownership","Owned marketplace listing unavailable.");
  const item=listing.inventory_items;
  const {data:photos,error:photoError}=await db.from("item_photos").select("storage_path").eq("item_id",item.id).order("sort_order");
  if(photoError)throw new ProviderFailure("photos","Photo metadata unavailable");
  const result:EffectiveProduct["photos"]=[];
  for(const photo of photos) {
    if(!ownedPhotoPath(photo.storage_path,owner,item.id))throw new ProviderFailure("photo_owner","Invalid owned image path");
    if(media) {
      const signed=await db.storage.from(PHOTO_BUCKET).createSignedUrl(photo.storage_path,3600);
      if(signed.error)throw new ProviderFailure("photos","Could not authorize a private listing image.");
      const download=await db.storage.from(PHOTO_BUCKET).download(photo.storage_path);
      if(download.error)throw new ProviderFailure("photos","Could not read a private listing image.");
      result.push({url:signed.data.signedUrl,blob:download.data});
    } else result.push({url:""});
  }
  const config=strings(listing.marketplace_specifics);
  return {item,listing,title:listing.title_override??item.title,description:listing.description_override??item.description??"",price:listing.price_override??item.default_price??0,currency:"USD",photos:result,config};
}
export async function providerReview(actor:MarketplaceActor,listingId:string) {
  const p=await ownedProduct(actor,listingId);
  if(!isProvider(p.listing.marketplace))return {state:"Manual" as const,issues:["Copy the prepared details and list on the marketplace yourself."]};
  try {const c=await loadConnection(actor,p.listing.marketplace);return adapter(p.listing.marketplace).validate(p,c);}
  catch(error){return {state:error instanceof ProviderFailure&&error.code==="configuration"?"Provider access unavailable" as const:"Authentication required" as const,issues:[error instanceof ProviderFailure?error.message:"Connection is unavailable"]};}
}
export async function operateListing(actor:MarketplaceActor,listingId:string,action:Action) {
  const owner=await requireMarketplaceActor(actor,action);
  const db=marketplaceDatabase();let p=await ownedProduct(actor,listingId);
  if(!isProvider(p.listing.marketplace))throw new ProviderFailure("manual","This destination is manual only.");
  const provider=p.listing.marketplace,c=await loadConnection(actor,provider),a=adapter(provider);
  if(p.listing.connection_id && p.listing.connection_id!==c.id)throw new ProviderFailure("environment","The stored listing belongs to another connection/environment.");
  if(action==="publish"||action==="update") {
    const valid=a.validate(p,c);if(valid.state!=="Ready")throw new ProviderFailure("validation",`${valid.state}: ${valid.issues.join("; ")}`);
  }
  const run=randomUUID();
  const claim=await db.rpc("claim_marketplace_operation",{p_owner:owner,p_listing:listingId,p_run:run,p_connection:c.id,p_action:action});
  if(claim.error)throw new ProviderFailure("operation_busy","This item has changed, is no longer eligible, or has an in-progress/uncertain operation. Reconcile before retrying.");
  const refs={...strings(p.listing.provider_references)};
  try {
    // Reload AFTER claiming the per-listing fence. A concurrent/earlier attempt
    // may have checkpointed an external draft while this request was waiting.
    p=await ownedProduct(actor,listingId,action==="publish"||action==="update");
    Object.assign(refs,strings(p.listing.provider_references));
    if(action==="publish"||action==="update") {
      const validation=a.validate(p,c);
      if(validation.state!=="Ready")throw new ProviderFailure("validation",`${validation.state}: ${validation.issues.join("; ")}`);
    }
    const checkpoint=async(saved:Record<string,string>)=>{
      Object.assign(refs,saved);
      const external=saved.listingId||saved.itemId;
      const update=await db.from("marketplace_listings").update({provider_references:refs,...(external?{external_listing_id:external}:{})}).eq("id",listingId).eq("connection_id",c.id);
      if(update.error)throw new ProviderFailure("checkpoint","The provider reference could not be stored. Reconcile before retrying.",false,true);
    };
    let result:ExternalListing;
    if(action==="publish")result=await a.publish(p,c,checkpoint);
    else if(action==="update"&&a.update)result=await a.update(p,c);
    else if(action==="delist"&&a.delist)result=await a.delist(p,c);
    else if(action==="status"&&a.status)result=await a.status(p,c);
    else throw new ProviderFailure("unsupported","This provider does not support that operation.");
    Object.assign(refs,result.refs);
    // Lock master + listing and finish atomically. A concurrent sale cannot be
    // overwritten by a late publication response; it creates delisting work.
    const finish=await db.rpc("finish_marketplace_operation",{p_owner:owner,p_run:run,p_result:{...result,refs} as Json});
    if(finish.error)throw new ProviderFailure("operation_finish","Provider outcome could not be stored. Reconcile before retrying.",false,true);
    const needsDelist=record(finish.data).needs_delist===true;
    return {listingId,provider,state:result.state,url:result.url,needsDelist};
  } catch(error) {
    const failure=error instanceof ProviderFailure?error:new ProviderFailure("operation_uncertain","Operation could not be confirmed. Check external status before retrying.",false,true);
    const uncertain=failure.uncertain||action==="status";
    await db.from("marketplace_sync_runs").update({status:uncertain?"uncertain":"error",error_code:failure.code,message:failure.message,finished_at:new Date().toISOString()}).eq("id",run).eq("user_id",owner);
    await db.from("marketplace_listings").update({sync_error:failure.message,...(action==="publish"?{status:"error" as const,error_message:failure.message}:{}),...(action==="delist"?{delisting_status:"error" as const,delisting_error:failure.message}:{})}).eq("id",listingId).eq("connection_id",c.id).neq("status","sold");
    throw failure;
  }
}
export async function publishItem(actor:MarketplaceActor,itemId:string,action:"publish"|"update"|"status"="publish") {
  const owner=await requireMarketplaceActor(actor,action);
  const db=marketplaceDatabase();
  const {data:item,error}=await db.from("inventory_items").select("id,marketplace_listings(id,marketplace,status,external_listing_id)").eq("id",itemId).eq("user_id",owner).single();
  if(error)throw new ProviderFailure("ownership","Owned item unavailable");
  return independently(item.marketplace_listings,async l=>{
    const result=await operateListing(actor,l.id,action);
    if(result.needsDelist)await drainDelisting(actor,itemId);
    return result;
  });
}
export async function drainDelisting(actor:MarketplaceActor,itemId?:string,listingId?:string) {
  const owner=await requireMarketplaceActor(actor,"delist");
  const db=marketplaceDatabase();
  let query=db.from("marketplace_listings").select("*,inventory_items!inner(user_id)").eq("inventory_items.user_id",owner).in("delisting_status",["required","error","pending"]);
  if(itemId)query=query.eq("item_id",itemId);
  if(listingId)query=query.eq("id",listingId);
  const {data,error}=await query.limit(100);if(error)throw new ProviderFailure("delist_queue","Delisting requirements could not be loaded.");
  return independently(data,async listing=>{
    if(!listing.connection_id||!listing.external_listing_id||!isProvider(listing.marketplace))return {listingId:listing.id,state:"Manual verification required"};
    if(listing.delisting_status==="pending")return operateListing(actor,listing.id,"status");
    if(listing.status!=="live"&&listing.status!=="publishing")return {listingId:listing.id,state:"Manual verification required"};
    return operateListing(actor,listing.id,"delist");
  });
}
async function storeSale(actor:MarketplaceActor,connectionId:string,sale:import("../contracts").NormalizedSale,listings:MarketplaceListing[]) {
  const owner=await requireMarketplaceActor(actor,"sync");
  if(actor.kind==="webhook"&&actor.connectionId!==connectionId)throw new ProviderFailure("webhook_account","Webhook connection mismatch");
  const db=marketplaceDatabase(),listing=matchSale(sale,listings);
  if(!validateNormalizedSale(sale)||!listing) {
    const {error}=await db.from("marketplace_events").upsert({user_id:owner,connection_id:connectionId,event_key:sale.eventId.slice(0,500),status:listing?"error":"unmatched",listing_id:listing?.id||null,message:listing?"Unsupported quantity, date, amount, or currency; review manually.":"No unique owned Crosslisting listing matches this sale."},{onConflict:"connection_id,event_key"});
    if(error)throw new ProviderFailure("sale_audit","Unmatched sale could not be recorded");
    return {state:"attention"};
  }
  const result=await db.rpc("record_marketplace_sale",{p_connection:connectionId,p_event:sale.eventId,p_listing:listing.id,p_amount:sale.amount,p_currency:sale.currency,p_sold_at:sale.soldAt});
  if(result.error)throw new ProviderFailure("sale_save","The external sale could not be recorded. Retry sync.");
  const value=record(result.data);
  if(!value.conflict)await drainDelisting(actor,listing.item_id);
  return value;
}
export async function syncOrder(actor:MarketplaceActor,p:Provider,orderId:string) {
  await requireMarketplaceActor(actor,"sync",p);
  const c=await loadConnection(actor,p),a=adapter(p),db=marketplaceDatabase();
  if(!a.orderSales)throw new ProviderFailure("unsupported","Provider does not support individual order retrieval");
  const {data:listings,error}=await db.from("marketplace_listings").select("*").eq("connection_id",c.id);
  if(error)throw new ProviderFailure("sync","Could not load connection listings");
  const sales=await a.orderSales(c,orderId);
  if(!sales.length)throw new ProviderFailure("order_pending","The provider has not confirmed a paid order yet; retry delivery.",true);
  for(const sale of sales)await storeSale(actor,c.id,sale,listings);
  return {count:sales.length};
}
export async function syncProvider(actor:MarketplaceActor,p:Provider) {
  const owner=await requireMarketplaceActor(actor,"sync",p);
  const c=await loadConnection(actor,p),a=adapter(p),db=marketplaceDatabase();
  if(!a.sales)throw new ProviderFailure("unsupported","This connector has no authorized order-sync capability.");
  const {data:listings,error}=await db.from("marketplace_listings").select("*").eq("connection_id",c.id);
  if(error)throw new ProviderFailure("sync","Could not load owned connection listings");
  const run=randomUUID();
  const started=await db.from("marketplace_sync_runs").insert({id:run,user_id:owner,connection_id:c.id,action:"sync",status:"running"});
  if(started.error)throw new ProviderFailure("sync","Could not record sync start");
  let count=0,cursor=c.metadata.syncCursor||undefined;
  try {
    // Bounded work per request; the next manual/worker run resumes saved cursor.
    for(let page=0;page<3;page++) {
      const result=await a.sales(c,cursor);
      for(const sale of result.sales){await storeSale(actor,c.id,sale,listings);count++;}
      cursor=result.cursor;
      const saved=await db.from("marketplace_connections").update({metadata:{...c.metadata,syncCursor:cursor||""}}).eq("id",c.id).eq("user_id",owner);
      if(saved.error)throw new ProviderFailure("sync_cursor","Sync cursor could not be saved. Retry safely; sales are deduplicated.");
      if(!cursor)break;
    }
    const finish=await db.from("marketplace_sync_runs").update({status:"succeeded",finished_at:new Date().toISOString(),message:cursor?"More orders remain; run Sync again.":"Order scan completed."}).eq("id",run).eq("user_id",owner);
    if(finish.error)throw new ProviderFailure("sync_log","Sync completion could not be recorded");
    return {count,more:Boolean(cursor)};
  } catch(error){await db.from("marketplace_sync_runs").update({status:"error",error_code:"sync_failed",message:"Order scan failed; retry sync. Previously recorded sales remain.",finished_at:new Date().toISOString()}).eq("id",run).eq("user_id",owner);throw error;}
}
export async function syncAll(actor:MarketplaceActor) {
  const owner=await requireMarketplaceActor(actor,"manage");
  const {data,error}=await marketplaceDatabase().from("marketplace_connections").select("marketplace,environment").eq("user_id",owner).in("connection_status",["connected","setup_required"]);
  if(error)throw new ProviderFailure("connections","Connections could not be loaded");
  const current=data.filter(c=>{
    if(c.marketplace==="facebook_marketplace")return false;
    try{return c.environment===environment(c.marketplace);}catch{return true;}
  });
  const results=await independently(current,c=>syncProvider(actor,c.marketplace));
  const delisting=await drainDelisting(actor);
  return {results,delisting};
}
