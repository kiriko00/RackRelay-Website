import { entries, id, strings, ProviderFailure, type EffectiveProduct, type HttpTransport, type ProviderAdapter, type ProviderConnection } from "../contracts";
import { providerRequest } from "../http";
import { assertReady, metaPayload, validateProvider } from "../transformers";

export function metaAdapter(version:string,http:HttpTransport=fetch):ProviderAdapter {
  if(!/^v\d+\.\d+$/.test(version))throw new ProviderFailure("version","Configure an approved supported Meta Graph API version.");
  const call=(c:ProviderConnection,path:string,method="GET",body?:unknown)=>providerRequest(http,`https://graph.facebook.com/${version}/${encodeURIComponent(c.metadata.catalogId)}${path}`,{method,headers:{Authorization:`Bearer ${c.accessToken}`,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
  async function batch(p:EffectiveProduct,c:ProviderConnection,method:"CREATE"|"UPDATE"|"DELETE",checkpoint?:(refs:Record<string,string>)=>Promise<void>) {
    const data=await call(c,"/items_batch","POST",{item_type:"PRODUCT_ITEM",requests:[{method,data:method==="DELETE"?{id:p.listing.id}:metaPayload(p,c)}]});
    const handle=id(Array.isArray(data.handles)?data.handles[0]:data.handle);
    await checkpoint?.({handle,batchAction:method});
    // A completed feed ingestion is not proof of Marketplace distribution.
    return {externalId:p.listing.id,state:"publishing" as const,refs:{handle,batchAction:method}};
  }
  return {provider:"facebook_marketplace",capabilities:["authentication","create","update","delist","status"],validate:(p,c)=>validateProvider("facebook_marketplace",p,c),
    async setup(c){
      if(!c.metadata.sellerName||!c.metadata.sellerId||c.metadata.partnerApproved!=="yes")throw new ProviderFailure("partner_setup","Approved catalog, seller ID, and seller display name are required.");
      if(c.metadata.sellerSession) {
        const status=await call(c,`/check_marketplace_partner_sellers_status?session_id=${encodeURIComponent(c.metadata.sellerSession)}`);
        const data=entries(status.data)[0];
        if(!data)throw new ProviderFailure("seller_status","Meta seller upload status is unavailable.");
        if(entries(data.sample_errors).length)throw new ProviderFailure("seller_rejected","Meta rejected the partner seller. Review catalog setup in Commerce Manager.");
        return {...c.metadata,sellerReady:data.status==="completed"?"yes":"no"};
      }
      const data=await call(c,"/marketplace_partner_sellers_details","POST",{requests:[{method:"CREATE",data:{seller_id:c.metadata.sellerId,seller_name:c.metadata.sellerName}}]});
      return {...c.metadata,sellerSession:id(data.session_id),sellerReady:"no"};
    },
    async publish(p,c,checkpoint){assertReady("facebook_marketplace",p,c);return batch(p,c,"CREATE",checkpoint);},
    async update(p,c){assertReady("facebook_marketplace",p,c);return batch(p,c,"UPDATE");},
    delist:(p,c)=>batch(p,c,"DELETE"),
    async status(p,c){const refs=strings(p.listing.provider_references);if(!refs.handle)throw new ProviderFailure("batch_handle","No Meta batch handle is stored");
      const response=await call(c,`/check_batch_request_status?handle=${encodeURIComponent(refs.handle)}`),data=entries(response.data)[0];
      if(!data)throw new ProviderFailure("batch_unknown","Meta batch status is unavailable.");
      if(Number(data.errors_total_count)>0||entries(data.errors).length||(Array.isArray(data.ids_of_invalid_requests)&&data.ids_of_invalid_requests.length))throw new ProviderFailure("batch_rejected","Meta rejected the catalog item. Review Commerce Manager issues.");
      return {externalId:p.listing.id,state:data.status==="finished"&&refs.batchAction==="DELETE"?"delisted":"publishing",refs};
    },
  };
}
