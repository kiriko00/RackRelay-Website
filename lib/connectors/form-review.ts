import type { ListingFormState } from "../listing/types";
import type { Marketplace } from "../supabase/database.types";
import type { ConnectionView } from "./views";
import { validateProvider } from "./transformers";
import type { EffectiveProduct,Provider } from "./contracts";

export function formProviderReview(form:ListingFormState,provider:Marketplace,photos:number,view?:ConnectionView) {
  if(provider==="poshmark"||provider==="grailed")return {state:"Manual",issues:["Prepared data only. Publish on the marketplace yourself and explicitly confirm the external listing."]};
  if(!view?.canConnect)return {state:"Provider access unavailable",issues:view?.missing.length?view.missing:[view?.state||"Configure an authorized marketplace connection first"]};
  const key=provider==="facebook_marketplace"?"facebook":provider,draft=form.marketplaces[key];
  const product:EffectiveProduct={item:{id:"",user_id:"",status:"draft",sold_at:null,deletion_pending:false,quantity:Number(form.master.quantity),brand:form.master.brand,condition:form.master.condition,condition_notes:form.master.conditionNotes},listing:{id:"",item_id:"",marketplace:provider,status:"draft",external_listing_id:null,external_listing_url:null,provider_references:{},connection_id:null,published_at:null},title:draft.overrides.title??form.master.title,description:draft.overrides.description??form.master.description,price:Number(draft.overrides.price??form.master.price),currency:"USD",photos:Array.from({length:photos},()=>({url:""})),config:draft.specifics};
  return validateProvider(provider as Provider,product,view.connected?{metadata:view.metadata}:undefined);
}
