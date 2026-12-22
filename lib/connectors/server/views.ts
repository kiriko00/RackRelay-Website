import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireIdentity } from "@/lib/auth/server";
import { connectorOrder,connectorMetadata } from "../config";
import { strings } from "../contracts";
import { environment,isProvider,missingConfiguration } from "./configuration";
import type { ConnectionView } from "../views";

export async function connectionViews():Promise<ConnectionView[]> {
  const identity=await requireIdentity(),db=await createClient();
  // Explicit safe column projection. Never SELECT * into a browser view model.
  const {data,error}=await db.from("marketplace_connections").select("id,marketplace,environment,connection_status,provider_account_id,metadata,connected_at").eq("user_id",identity.id);
  return connectorOrder.map(provider=>{
    if(!isProvider(provider))return {provider,state:"Manual",type:"Manual",capabilities:[],missing:[],metadata:{}};
    let env="";try{env=environment(provider);}catch{/* exposed only as a configuration requirement */}
    const row=data?.find(row=>row.marketplace===provider&&row.environment===env);
    const missing=missingConfiguration(provider);
    if(error)missing.push("Apply the marketplace integration migration");
    const assigned=provider==="vinted"?identity.id===process.env.VINTED_OWNER_USER_ID:provider==="facebook_marketplace"?identity.id===process.env.META_OWNER_USER_ID:true;
    const state=!assigned||missing.length?provider==="vinted"?"Restricted access":provider==="depop"||provider==="facebook_marketplace"?"Partner access required":"Setup required":row?.connection_status==="connected"?"Connected":row?.connection_status==="setup_required"?"Setup required":row?.connection_status==="reauth_required"?"Reconnect required":"Not connected";
    return {provider,id:row?.id,environment:env,state,type:provider==="depop"||provider==="facebook_marketplace"?"Official partner API":provider==="vinted"?"Official Pro API":"Official OAuth API",capabilities:[...connectorMetadata[provider].implemented],missing,metadata:row?strings(row.metadata):{},canConnect:assigned&&!missing.length,connected:Boolean(assigned&&!missing.length&&row&&["connected","setup_required"].includes(row.connection_status))};
  });
}
