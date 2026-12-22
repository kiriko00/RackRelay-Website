import { entries, id, strings, ProviderFailure, type EffectiveProduct, type HttpTransport, type ProviderAdapter, type ProviderConnection } from "../contracts";
import { providerRequest } from "../http";
import { assertReady, etsyPayload, validateProvider } from "../transformers";
import { etsySales } from "../orders";

export function etsyAdapter(apiKey:string,http:HttpTransport=fetch):ProviderAdapter {
  const call=(c:ProviderConnection,path:string,method="GET",body?:BodyInit,json=false)=>providerRequest(http,`https://api.etsy.com/v3/application${path}`,{method,headers:{Authorization:`Bearer ${c.accessToken}`,"x-api-key":apiKey,...(body instanceof FormData?{}:{"Content-Type":json?"application/json":"application/x-www-form-urlencoded"})},body});
  const listingId=(p:EffectiveProduct)=>strings(p.listing.provider_references).listingId||p.listing.external_listing_id;
  async function status(p:EffectiveProduct,c:ProviderConnection) {
    const listing=listingId(p);if(!listing) throw new ProviderFailure("external_id","No Etsy listing ID is saved");
    const data=await call(c,`/listings/${encodeURIComponent(listing)}`);
    const state=data.state==="active"?"live" as const:data.state==="sold_out"?"sold" as const:data.state==="draft"?"draft" as const:["inactive","expired"].includes(String(data.state))?"delisted" as const:"error" as const;
    return {externalId:listing,state,url:typeof data.url==="string"?data.url:`https://www.etsy.com/listing/${listing}`,refs:{listingId:listing}};
  }
  async function update(p:EffectiveProduct,c:ProviderConnection) {
    assertReady("etsy",p,c);
    const listing=listingId(p);if(!listing) throw new ProviderFailure("external_id","No Etsy listing ID saved");
    const base=`/shops/${encodeURIComponent(c.metadata.shopId)}/listings/${encodeURIComponent(listing)}`;
    const current=await call(c,`/listings/${encodeURIComponent(listing)}`);
    if(current.state==="sold_out"||current.quantity===0)throw new ProviderFailure("sold_externally","Etsy stock is sold out. Sync its order instead of reactivating/restocking it.");
    const payload=etsyPayload(p);
    await call(c,base,"PATCH",new URLSearchParams(Object.entries(payload).map(([k,v])=>[k,String(v)])));
    await call(c,`/listings/${encodeURIComponent(listing)}/inventory`,"PUT",JSON.stringify({products:[{sku:`cl-${p.listing.id}`,property_values:[],offerings:[{price:p.price,quantity:1,is_enabled:true,readiness_state_id:Number(p.config.readiness_state_id)}]}],price_on_property:[],quantity_on_property:[],sku_on_property:[]}),true);
    const old=entries((await call(c,`/listings/${encodeURIComponent(listing)}/images`)).results);
    for(let index=0;index<p.photos.length;index++) {
      const blob=p.photos[index].blob;
      if(!blob) throw new ProviderFailure("image_missing","A private image could not be read for Etsy upload.");
      const body=new FormData();body.set("image",blob,`photo-${index+1}.${blob.type==="image/png"?"png":blob.type==="image/webp"?"webp":"jpg"}`);body.set("rank",String(index+1));body.set("overwrite","true");
      await call(c,`${base}/images`,"POST",body);
    }
    for(const image of old.filter(x=>Number(x.rank)>p.photos.length)) await call(c,`${base}/images/${encodeURIComponent(id(image.listing_image_id))}`,"DELETE");
    return status(p,c);
  }
  return {
    provider:"etsy",capabilities:["authentication","create","update","delist","status","sales","webhooks"],validate:(p,c)=>validateProvider("etsy",p,c),
    async setup(c) {
      const me=await call(c,"/users/me"), shop=await call(c,`/users/${encodeURIComponent(id(me.user_id))}/shops`);
      return {...c.metadata,shopId:id(shop.shop_id),accountId:id(me.user_id),currency:id(shop.currency_code)};
    },
    async publish(p,c,checkpoint) {
      assertReady("etsy",p,c);
      let listing=listingId(p);
      if(!listing) {
        const payload=etsyPayload(p);
        const data=await call(c,`/shops/${encodeURIComponent(c.metadata.shopId)}/listings`,"POST",new URLSearchParams(Object.entries(payload).map(([k,v])=>[k,String(v)])));
        listing=id(data.listing_id);await checkpoint({listingId:listing});
      }
      const working={...p,listing:{...p.listing,external_listing_id:listing,provider_references:{listingId:listing}}};
      await update(working,c);
      await call(c,`/shops/${encodeURIComponent(c.metadata.shopId)}/listings/${encodeURIComponent(listing)}`,"PATCH",new URLSearchParams({state:"active"}));
      return status(working,c);
    },update,status,
    async delist(p,c) {
      const listing=listingId(p);if(!listing)throw new ProviderFailure("external_id","No Etsy listing ID saved");
      const before=await status(p,c);
      if(before.state==="draft") await call(c,`/listings/${encodeURIComponent(listing)}`,"DELETE");
      else if(before.state!=="delisted"&&before.state!=="sold") await call(c,`/shops/${encodeURIComponent(c.metadata.shopId)}/listings/${encodeURIComponent(listing)}`,"PATCH",new URLSearchParams({state:"inactive"}));
      return before.state==="draft"?{...before,state:"delisted"}:status(p,c);
    },
    async sales(c,cursor) {
      const offset=Number(cursor||0);if(!Number.isSafeInteger(offset)||offset<0)throw new ProviderFailure("cursor","Invalid Etsy sync cursor");
      const data=await call(c,`/shops/${encodeURIComponent(c.metadata.shopId)}/receipts?was_paid=true&was_canceled=false&limit=50&offset=${offset}&sort_on=created&sort_order=asc`);
      const receipts=entries(data.results);
      const sales=etsySales(receipts);
      return {sales,...(offset+receipts.length<Number(data.count)?{cursor:String(offset+50)}:{})};
    },
    orderSales:async(c,orderId)=>etsySales([await call(c,`/shops/${encodeURIComponent(c.metadata.shopId)}/receipts/${encodeURIComponent(orderId)}`)]),
  };
}
