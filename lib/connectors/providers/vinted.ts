import { entries, id, record, strings, ProviderFailure, type EffectiveProduct, type HttpTransport, type ProviderAdapter, type ProviderConnection } from "../contracts";
import { providerRequest } from "../http";
import { vintedSignature } from "../security";
import { assertReady, validateProvider, vintedPayload } from "../transformers";

export function vintedAdapter(http:HttpTransport=fetch):ProviderAdapter {
  const call=(c:ProviderConnection,path:string,method="GET",body?:unknown)=>{
    if(!c.accessToken||!c.signingKey) throw new ProviderFailure("restricted","Restricted access: Vinted Pro keys are not configured.");
    const raw=body===undefined?"":JSON.stringify(body);
    return providerRequest(http,`${c.environment==="sandbox"?"https://pro-public-sandbox.svc.vinted.com":"https://pro.svc.vinted.com"}${path}`,{method,headers:{"X-Vpi-Access-Key":c.accessToken,"X-Vpi-Hmac-Sha256":vintedSignature(method,path,raw,c.accessToken,c.signingKey),"Content-Type":"application/json"},...(raw?{body:raw}:{})});
  };
  const external=(p:EffectiveProduct)=>strings(p.listing.provider_references).itemId||p.listing.external_listing_id;
  async function status(p:EffectiveProduct,c:ProviderConnection) {
    const item=external(p);if(!item)throw new ProviderFailure("external_id","No Vinted item ID is stored. Reconcile item_reference through GetItems.");
    const data=await call(c,`/api/v1/items/${encodeURIComponent(item)}/status`);
    const state=data.status==="ACTIVE"?"live" as const:data.status==="SOLD"?"sold" as const:data.status==="DELETED"?"delisted" as const:data.status==="IN_PROGRESS"?"publishing" as const:"error" as const;
    return {externalId:item,state,refs:{itemId:item,...(data.marketplace_item_id?{marketplaceItemId:String(data.marketplace_item_id)}:{})}};
  }
  return {provider:"vinted",capabilities:["authentication","create","update","delist","status","sales","webhooks","ontology"],validate:(p,c)=>validateProvider("vinted",p,c),
    async publish(p,c,checkpoint){assertReady("vinted",p,c);
      if(p.photos.some(x=>x.blob && x.blob.size>5*1024*1024))throw new ProviderFailure("photo_size","Vinted images must be at most 5 MB.");
      const existing=external(p);if(existing)return status(p,c);
      // item_reference is deterministic. No successful 202 is called Live.
      const data=await call(c,"/api/v1/items","POST",{items:[vintedPayload(p)]});
      const item=entries(data.items).find(x=>x.item_reference===p.listing.id);
      if(!item)throw new ProviderFailure("response_invalid","Vinted did not return the submitted item reference.",false,true);
      const itemId=id(item.item_id);await checkpoint({itemId});
      return {externalId:itemId,state:"publishing",refs:{itemId}};
    },
    async update(p,c){assertReady("vinted",p,c);const item=external(p);if(!item)throw new ProviderFailure("external_id","Vinted item ID required");
      const {item_reference,...payload}=vintedPayload(p);void item_reference;
      const response=await call(c,"/api/v1/items","PUT",{items:[{...payload,item_id:item}]});
      if(!entries(response.items).some(entry=>entry.item_id===item&&entry.accepted===true))throw new ProviderFailure("update_rejected","Vinted did not accept this item update. It may be sold or unavailable; sync/reconcile first.");
      return {externalId:item,state:"publishing",refs:{itemId:item}};
    },status,
    async delist(p,c){const item=external(p);if(!item)throw new ProviderFailure("external_id","Vinted item ID required");
      const before=await status(p,c);if(before.state==="delisted"||before.state==="sold")return before;
      const response=await call(c,"/api/v1/items","DELETE",{item_ids:[item]});
      if(!entries(response.items).some(x=>x.item_id===item&&x.accepted===true))throw new ProviderFailure("delete_rejected","Vinted did not accept this item deletion.");
      return {externalId:item,state:"publishing",refs:{itemId:item}};
    },
    ontology:c=>call(c,"/api/v1/ontologies"),
    async sales(c,cursor){const data=await call(c,`/api/v1/orders${cursor?`?after-id=${encodeURIComponent(cursor)}`:""}`);
      const orders=entries(data.orders),sales=[];
      for(const summary of orders){const order=await call(c,`/api/v1/orders/${encodeURIComponent(id(summary.id))}`);
        if(["CANCELED","RETURN_REQUESTED","RETURN_INITIATED","RETURN_SHIPPED","RETURN_DELIVERED","RETURN_LOST"].includes(String(order.status)))continue;
        for(const item of entries(order.items))sales.push({eventId:`${id(order.id)}:${id(item.id)}`,externalId:id(item.id),sku:typeof item.item_reference==="string"?item.item_reference:undefined,amount:Number(item.price),currency:id(order.currency),soldAt:id(order.created_at),quantity:1});
      }
      return {sales,...(orders.length===250?{cursor:id(orders[orders.length-1].id)}:{})};
    },
    async registerWebhook(c,url){const data=await call(c,"/api/v1/webhooks","POST",{url,event_types:["ITEM_SOLD","CREATE_ITEM_SUCCESS","DELETE_ITEM_SUCCESS","UPDATE_ITEM_SUCCESS","CREATE_ITEM_FAILURE","DELETE_ITEM_FAILURE","UPDATE_ITEM_FAILURE"]});return {id:id(record(data.webhook).id),secret:id(data.signing_key)};},
  };
}
