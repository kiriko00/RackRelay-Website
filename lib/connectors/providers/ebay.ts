import { entries, id, record, strings, ProviderFailure, type EffectiveProduct, type HttpTransport, type ProviderAdapter, type ProviderConnection } from "../contracts";
import { providerRequest } from "../http";
import { assertReady, ebayPayload, validateProvider } from "../transformers";
import { ebaySales } from "../orders";

export function ebayAdapter(http:HttpTransport=fetch):ProviderAdapter {
  const call=(c:ProviderConnection,path:string,method="GET",body?:unknown)=>providerRequest(http,`${c.environment==="sandbox"?"https://api.sandbox.ebay.com":"https://api.ebay.com"}${path}`,{method,headers:{Authorization:`Bearer ${c.accessToken}`,"Content-Type":"application/json","Content-Language":"en-US"},...(body===undefined?{}:{body:JSON.stringify(body)})});
  async function offerId(p:EffectiveProduct,c:ProviderConnection) {
    const refs=strings(p.listing.provider_references);
    if(refs.offerId) return refs.offerId;
    const data=await call(c,`/sell/inventory/v1/offer?sku=${encodeURIComponent(`cl-${p.listing.id}`)}&marketplace_id=EBAY_US&format=FIXED_PRICE`);
    const offers=entries(data.offers);
    if(offers.length!==1) throw new ProviderFailure("reconciliation_required","Expected one eBay offer for this listing SKU. Reconcile in eBay before retrying.");
    return id(offers[0].offerId);
  }
  async function status(p:EffectiveProduct,c:ProviderConnection) {
    const offer=await offerId(p,c), data=await call(c,`/sell/inventory/v1/offer/${encodeURIComponent(offer)}`), listing=record(data.listing);
    const externalId=listing.listingId ? id(listing.listingId) : p.listing.external_listing_id||offer;
    const state=listing.listingOnHold===true?"error" as const:Number(listing.soldQuantity)>0?"sold" as const:listing.listingStatus==="ENDED"?"delisted" as const:data.status==="PUBLISHED"&&listing.listingStatus==="ACTIVE"?"live" as const:data.status==="UNPUBLISHED"?(p.listing.external_listing_id?"delisted" as const:"draft" as const):"publishing" as const;
    return {externalId,state,refs:{offerId:offer,sku:`cl-${p.listing.id}`},...(listing.listingId?{url:`https://${c.environment==="sandbox"?"www.sandbox.ebay.com":"www.ebay.com"}/itm/${encodeURIComponent(externalId)}`}:{})};
  }
  return {
    provider:"ebay",capabilities:["authentication","create","update","delist","status","sales","webhooks"],validate:(p,c)=>validateProvider("ebay",p,c),
    async setup(c) {
      const account=await call(c,"/commerce/identity/v1/user/");
      const locations=await call(c,"/sell/inventory/v1/location?limit=100");
      const metadata:Record<string,string>={...c.metadata,accountId:id(account.userId)};
      const active=entries(locations.locations).filter(x=>x.merchantLocationStatus==="ENABLED");
      if(!metadata.merchantLocationKey && active.length===1) metadata.merchantLocationKey=id(active[0].merchantLocationKey);
      if(metadata.merchantLocationKey && !active.some(x=>x.merchantLocationKey===metadata.merchantLocationKey)) delete metadata.merchantLocationKey;
      for(const [kind,key]of [["fulfillment","fulfillmentPolicyId"],["payment","paymentPolicyId"],["return","returnPolicyId"]] as const) {
        const policies=entries((await call(c,`/sell/account/v1/${kind}_policy?marketplace_id=EBAY_US`))[`${kind}Policies`]);
        if(!metadata[key]&&policies.length===1) metadata[key]=id(policies[0][key]);
        if(metadata[key]&&!policies.some(x=>String(x[key])===metadata[key])) delete metadata[key];
      }
      return metadata;
    },
    async publish(p,c,checkpoint) {
      assertReady("ebay",p,c);
      const payload=ebayPayload(p,c), base="/sell/inventory/v1";
      if(p.listing.external_listing_id||strings(p.listing.provider_references).offerId) {
        const current=await status(p,c);if(current.state==="sold")throw new ProviderFailure("sold_externally","eBay reports this item sold. Sync its order instead of restocking it.");
      }
      // PUT inventory is idempotent; deterministic per-listing SKU is never reused.
      await checkpoint({sku:payload.sku});
      await call(c,`${base}/inventory_item/${encodeURIComponent(payload.sku)}`,"PUT",payload.inventory);
      let offer=strings(p.listing.provider_references).offerId;
      if(!offer) {
        let existing:Record<string,unknown>[]=[];
        try{existing=entries((await call(c,`${base}/offer?sku=${encodeURIComponent(payload.sku)}&marketplace_id=EBAY_US&format=FIXED_PRICE`)).offers);}
        catch(error){if(!(error instanceof ProviderFailure)||!error.code.startsWith("provider_http_404"))throw error;}
        if(existing.length>1) throw new ProviderFailure("multiple_offers","Multiple eBay offers exist for this SKU; reconcile before publishing.");
        offer=existing.length ? id(existing[0].offerId) : id((await call(c,`${base}/offer`,"POST",payload.offer)).offerId);
        await checkpoint({offerId:offer,sku:payload.sku});
      }
      const previous=await call(c,`${base}/offer/${encodeURIComponent(offer)}`);
      if(previous.status!=="PUBLISHED") {
        const {sku,marketplaceId,format,...update}=payload.offer;void sku;void marketplaceId;void format;
        await call(c,`${base}/offer/${encodeURIComponent(offer)}`,"PUT",update);
        await call(c,`${base}/offer/${encodeURIComponent(offer)}/publish`,"POST");
      }
      return status({...p,listing:{...p.listing,provider_references:{offerId:offer}}},c);
    },
    async update(p,c) {
      assertReady("ebay",p,c);
      const payload=ebayPayload(p,c), offer=await offerId(p,c);
      const current=await status(p,c);
      if(current.state!=="live")throw new ProviderFailure("external_state","eBay listing is not confirmed active. Sync/reconcile before pushing an update.");
      const inventory=await call(c,`/sell/inventory/v1/inventory_item/${encodeURIComponent(payload.sku)}`);
      if(Number(record(record(inventory.availability).shipToLocationAvailability).quantity)!==1)throw new ProviderFailure("external_quantity","eBay stock is no longer one. Sync sales before updating; this action will not restock it.");
      await call(c,`/sell/inventory/v1/inventory_item/${encodeURIComponent(payload.sku)}`,"PUT",payload.inventory);
      const {sku,marketplaceId,format,...update}=payload.offer;
      void sku;void marketplaceId;void format;
      await call(c,`/sell/inventory/v1/offer/${encodeURIComponent(offer)}`,"PUT",update);
      return status(p,c);
    },
    status,
    async delist(p,c) {
      const offer=await offerId(p,c);
      const before=await status(p,c);
      if(before.state!=="delisted") await call(c,`/sell/inventory/v1/offer/${encodeURIComponent(offer)}/withdraw`,"POST");
      return status(p,c);
    },
    async sales(c,cursor) {
      const offset=Number(cursor||0);
      if(!Number.isSafeInteger(offset)||offset<0) throw new ProviderFailure("cursor","Invalid eBay sync cursor");
      const data=await call(c,`/sell/fulfillment/v1/order?limit=50&offset=${offset}`);
      const sales=ebaySales(entries(data.orders));
      return {sales,...(data.next?{cursor:String(offset+50)}:{})};
    },
    orderSales:async(c,orderId)=>ebaySales([await call(c,`/sell/fulfillment/v1/order/${encodeURIComponent(orderId)}`)]),
  };
}
