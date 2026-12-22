import { entries, id, strings, ProviderFailure, type EffectiveProduct, type HttpTransport, type ProviderAdapter, type ProviderConnection } from "../contracts";
import { providerRequest } from "../http";
import { assertReady, depopPayload, validateProvider } from "../transformers";
import { depopSales } from "../orders";

export function depopAdapter(http:HttpTransport=fetch):ProviderAdapter {
  const call=(c:ProviderConnection,path:string,method="GET",body?:unknown)=>providerRequest(http,`${c.environment==="staging"?"https://partnerapi-staging.depop.com":"https://partnerapi.depop.com"}${path}`,{method,headers:{Authorization:`Bearer ${c.accessToken}`,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const sku=(p:EffectiveProduct)=>strings(p.listing.provider_references).sku||`cl-${p.listing.id}`;
  async function status(p:EffectiveProduct,c:ProviderConnection) {
    const data=await call(c,`/api/v1/products/by-sku/${encodeURIComponent(sku(p))}/`);
    return {externalId:id(data.product_id),url:`https://www.depop.com/products/${encodeURIComponent(id(data.slug))}/`,state:data.status==="STATUS_ONSALE"?"live" as const:data.status==="STATUS_SOLD"?"sold" as const:"draft" as const,refs:{sku:sku(p)}};
  }
  async function update(p:EffectiveProduct,c:ProviderConnection) {
    assertReady("depop",p,c);
    if(p.listing.external_listing_id) {
      const current=await status(p,c);if(current.state!=="live")throw new ProviderFailure("external_state","Depop listing is not confirmed on sale. Sync/reconcile before updating; it will not be restocked.");
    }
    const data=await call(c,`/api/v1/products/by-sku/${encodeURIComponent(sku(p))}/`,"PUT",depopPayload(p));
    return {externalId:id(data.product_id),url:`https://www.depop.com/products/${encodeURIComponent(id(data.slug))}/`,state:"live" as const,refs:{sku:sku(p)}};
  }
  return {provider:"depop",capabilities:["authentication","create","update","delist","status","sales","webhooks"],validate:(p,c)=>validateProvider("depop",p,c),
    async publish(p,c,checkpoint){assertReady("depop",p,c);await checkpoint({sku:sku(p)});return update(p,c);},update,status,
    async delist(p,c){await call(c,`/api/v1/products/by-sku/${encodeURIComponent(sku(p))}/`,"DELETE");return {externalId:p.listing.external_listing_id||sku(p),state:"delisted",refs:{sku:sku(p)}};},
    async sales(c,cursor){const data=await call(c,`/api/v1/orders/?limit=50${cursor?`&cursor=${encodeURIComponent(cursor)}`:""}`);
      const sales=depopSales(entries(data.data));
      const meta=recordMeta(data.meta);return {sales,...(meta.has_more&&typeof meta.cursor==="string"?{cursor:meta.cursor}:{})};},
    orderSales:async(c,orderId)=>depopSales([await call(c,`/api/v1/orders/${encodeURIComponent(orderId)}/`)]),
    async registerWebhook(c,url){const data=await call(c,"/api/v1/webhooks/","POST",{url,enabled:true,event_types:["v1:order.new"]});
      if(!data.secret)throw new ProviderFailure("webhook_access","The provisioned Depop client did not return a webhook secret. Poll orders until access is granted.");
      return {id:id(data.webhook_id),secret:id(data.secret)};
    },
  };
}
function recordMeta(v:unknown):{has_more?:unknown;cursor?:unknown} {return v&&typeof v==="object"?v:{};}
