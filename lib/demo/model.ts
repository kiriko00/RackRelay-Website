import { emptyForm,marketplaces } from "../listing/config";
import { marketplaceIssues } from "../listing/validation";
import { masterPayload,listingPayload,parseSubmission } from "../listing/submission";
import type { ListingFormState } from "../listing/types";
import type { InventoryItem,MarketplaceListing,Marketplace,Sale } from "../supabase/database.types";
import type { InventoryView } from "../inventory/types";

export const DEMO_KEY="crosslisting-demo-v1";
export type DemoItem=InventoryView&{form:ListingFormState};
export interface DemoState {version:1;items:DemoItem[];sales:Sale[];activity:string[];failures:string[]}
export type DemoAction={type:"save";id:string;form:ListingFormState;photos:string[];now:string}|{type:"publish";id:string;now:string}|{type:"sale";id:string;provider:Marketplace|"local_pickup";amount:number;now:string}|{type:"remove";id:string;listingId:string;now:string}|{type:"manual";id:string;listingId:string;now:string}|{type:"archive";id:string;now:string}|{type:"delete";id:string};

export function demoItem(id:string,form:ListingFormState,photos:string[],now:string,previous?:DemoItem):DemoItem {
  const master=masterPayload(form.master) as Omit<InventoryItem,"id"|"user_id"|"status"|"created_at"|"updated_at"|"sold_at"|"revision"|"last_mutation_id"|"deletion_pending"|"selected_marketplaces">;
  const listings=listingPayload(form,photos.length).map((payload,index)=>{
    const l=payload as Partial<MarketplaceListing>,old=previous?.marketplace_listings.find(p=>p.marketplace===l.marketplace);
    return {id:old?.id||`${id}-listing-${index}`,item_id:id,marketplace:l.marketplace!,status:l.status!,external_listing_id:null,external_listing_url:null,provider_references:{},connection_id:null,last_synced_at:null,sync_error:null,external_state:null,error_message:null,published_at:null,sold_at:null,delisting_status:"none",delisting_error:null,created_at:now,updated_at:now,manual_listing_url:null,manual_published_at:null,manual_removed_at:null,...old,title_override:l.title_override??null,description_override:l.description_override??null,price_override:l.price_override??null,marketplace_specifics:l.marketplace_specifics??{},missing_fields:l.missing_fields??[]} as MarketplaceListing;
  });
  // Keep external/sale/removal history even if a destination is deselected.
  for(const old of previous?.marketplace_listings??[])if(!listings.some(l=>l.marketplace===old.marketplace)&&(old.status==="live"||old.status==="sold"||old.external_listing_id||old.manual_published_at))listings.push(old);
  const itemPhotos=photos.map((url,index)=>({id:`${id}-photo-${index}`,item_id:id,storage_path:"",sort_order:index,created_at:now,url}));
  return {...master,id,user_id:"demo-only",status:previous?.status??"draft",created_at:previous?.created_at??now,updated_at:now,sold_at:previous?.sold_at??null,revision:(previous?.revision??0)+1,last_mutation_id:null,deletion_pending:false,selected_marketplaces:listings.map(l=>l.marketplace),item_photos:itemPhotos.map(({url,...p})=>{void url;return p;}),photos:itemPhotos,marketplace_listings:listings,form:structuredClone(form)};
}
export function seedDemo():DemoState {
  const now="2026-12-03T12:00:00.000Z";
  const entries = [
    { id: "denim", title: "Carhartt WIP Detroit Jacket", brand: "Carhartt WIP", category: "Clothing", price: "85", photo: "denim-jacket", size: "M", color: "Indigo", condition: "Good", description: "Boxy work jacket with a contrast collar. Light fading along the cuffs." },
    { id: "sneakers", title: "Nike Dunk High Retro", brand: "Nike", category: "Footwear", price: "110", photo: "sneakers", size: "US 9", color: "White / red", condition: "Good", description: "High-top sneakers with light creasing at the toe. Spare laces included." },
    { id: "bag", title: "Dragon Diffusion Santa Croce Bag", brand: "Dragon Diffusion", category: "Bags", price: "145", photo: "leather-bag", size: "One size", color: "Tan", condition: "Good", description: "Woven shoulder bag with a soft structure and light wear at the base." },
    { id: "necklace", title: "Missoma Layered Chain Necklace", brand: "Missoma", category: "Jewelry", price: "42", photo: "necklace", size: "One size", color: "Gold tone", condition: "Good", description: "Layered chain with an adjustable clasp and light wear near the fastening." },
    { id: "knit", title: "Acne Studios Ribbed Crewneck", brand: "Acne Studios", category: "Clothing", price: "68", photo: "black-knit", size: "S", color: "Black", condition: "Good", description: "Ribbed crewneck with a relaxed fit. Minor pilling on the inside of the cuffs." },
  ];
  const items=entries.map(({id,photo,...details},i)=>{
    const f=emptyForm();
    Object.assign(f.master,{...details,quantity:"1",sku:`RR-${1041+i}`});
    const { price } = details;
    for(const p of ["ebay","depop","poshmark"] as const)f.marketplaces[p].selected=true;
    f.marketplaces.depop.overrides.price=String(Number(price)+5);
    const item=demoItem(id,f,[`/demo/${photo}.jpg`],now);
    if(i!==2){item.status="active";item.marketplace_listings=item.marketplace_listings.map(l=>({...l,status:"live",external_listing_id:l.marketplace==="poshmark"?null:`simulated-${l.id}`,published_at:now,manual_published_at:l.marketplace==="poshmark"?now:null,manual_listing_url:null}));}
    return item;
  });
  items[4].status="sold";items[4].sold_at=now;items[4].marketplace_listings=items[4].marketplace_listings.map(l=>({...l,status:l.marketplace==="ebay"?"sold":l.marketplace==="depop"?"delisted":"live",delisting_status:l.marketplace==="poshmark"?"required":l.marketplace==="depop"?"succeeded":"none"}));
  return {version:1,items,sales:[{id:"demo-sale-knit",item_id:"knit",marketplace_listing_id:items[4].marketplace_listings[0].id,sale_channel:"ebay",sale_price:68,currency:"USD",marketplace_fees:null,shipping_cost:null,sold_at:now,created_at:now,source_connection_id:null,source_event_id:null}],activity:["Acne Studios crewneck sold in the demo. Remove its Poshmark listing manually.","Santa Croce bag saved as a draft. Publish it to try a simulated failure and retry."],failures:[]};
}
export function restoreDemo(raw:string|null):DemoState {
  try {
    if(!raw||raw.length>4_000_000)return seedDemo();
    const s=JSON.parse(raw) as DemoState;
    if(s.version!==1||!Array.isArray(s.items)||s.items.length>100||!Array.isArray(s.sales)||!Array.isArray(s.activity)||!Array.isArray(s.failures))return seedDemo();
    if(!s.sales.every(sale=>typeof sale.id==="string"&&typeof sale.item_id==="string"&&typeof sale.sale_channel==="string"&&Number.isFinite(sale.sale_price)&&sale.sale_price>=0))return seedDemo();
    if(!s.activity.every(a=>typeof a==="string")||!s.failures.every(a=>typeof a==="string"))return seedDemo();
    for(const item of s.items){
      if(!/^[A-Za-z0-9-]{1,100}$/.test(item.id)||typeof item.title!=="string"||!["draft","active","sold","archived"].includes(item.status)||!Array.isArray(item.photos)||item.photos.length>12||!Array.isArray(item.marketplace_listings)||item.marketplace_listings.length>7||!Array.isArray(item.selected_marketplaces)||typeof item.created_at!=="string"||typeof item.updated_at!=="string")return seedDemo();
      if(item.photos.some(p=>typeof p.url!=="string"||!(/^\/demo\/(denim-jacket|leather-bag|necklace|sneakers|black-knit)\.jpg$/.test(p.url)||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.url))))return seedDemo();
      item.form=parseSubmission(item.form,false,item.photos.length);
      for(const listing of item.marketplace_listings)if(!/^[A-Za-z0-9-]{1,150}$/.test(listing.id)||!marketplaces.some(m=>(m.id==="facebook"?"facebook_marketplace":m.id)===listing.marketplace)||!Array.isArray(listing.missing_fields))return seedDemo();
    }
    return s;
  } catch{return seedDemo();}
}
export function reduceDemo(state:DemoState,action:DemoAction):DemoState {
  const next=structuredClone(state),item=next.items.find(i=>i.id===action.id);
  function log(message:string){next.activity=[message,...next.activity].slice(0,15);}
  if(action.type==="save") {
    if(!action.form.master.title.trim())throw new Error("A title is required.");
    if(item?.marketplace_listings.some(l=>(["live","publishing","sold"].includes(l.status)||l.external_listing_id||l.delisting_status!=="none")&&!action.form.marketplaces[l.marketplace==="facebook_marketplace"?"facebook":l.marketplace].selected))throw new Error("Keep destinations with external, sale, or removal history selected.");
    const saved=demoItem(action.id,parseSubmission(action.form,false,action.photos.length),action.photos,action.now,item);
    next.items=item?next.items.map(i=>i.id===item.id?saved:i):[saved,...next.items];log(`Saved ${saved.title} in this browser.`);return next;
  }
  if(!item)throw new Error("Demo item not found.");
  if(action.type==="delete") {
    if(item.marketplace_listings.some(l=>l.status==="live"||["required","pending","error"].includes(l.delisting_status)))throw new Error("Resolve demo listings and removal tasks before deleting.");
    next.items=next.items.filter(i=>i.id!==item.id);next.sales=next.sales.filter(s=>s.item_id!==item.id);log(`Deleted ${item.title} from the demo.`);return next;
  }
  item.updated_at=action.now;
  if(action.type==="publish") {
    if(item.sold_at||item.status==="archived")throw new Error("Sold or archived items cannot be published.");
    for(const listing of item.marketplace_listings) {
      if(listing.status==="live"||listing.marketplace==="poshmark"||listing.marketplace==="grailed")continue;
      const config=marketplaces.find(m=>m.id===(listing.marketplace==="facebook_marketplace"?"facebook":listing.marketplace))!;
      const issues=marketplaceIssues(item.form,config,item.photos.length);
      if(issues.length){listing.status="draft";listing.missing_fields=issues;continue;}
      const failure=`publish:${listing.id}`;
      if(listing.marketplace==="depop"&&!next.failures.includes(failure)){next.failures.push(failure);listing.status="error";listing.error_message="Simulated provider timeout. Retry simulated publishing; other destinations succeeded.";continue;}
      listing.status="live";listing.external_listing_id=`simulated-${listing.id}`;listing.error_message=null;listing.published_at=action.now;
    }
    if(item.marketplace_listings.some(l=>l.status==="live"))item.status="active";log(`Simulated publishing for ${item.title}. Check each destination.`);
  }
  if(action.type==="manual") {
    if(item.sold_at||item.status==="archived")throw new Error("This item cannot be published.");
    const l=item.marketplace_listings.find(l=>l.id===action.listingId);if(!l)throw new Error("Listing unavailable.");
    l.status="live";l.manual_published_at=action.now;item.status="active";log(`Simulated manual publication of ${item.title}.`);
  }
  if(action.type==="sale") {
    if(item.sold_at||next.sales.some(s=>s.item_id===item.id))return state;
    if(!Number.isFinite(action.amount)||action.amount<0)throw new Error("Enter a valid sale amount.");
    item.status="sold";item.sold_at=action.now;
    const source=item.marketplace_listings.find(l=>l.marketplace===action.provider);
    next.sales.unshift({id:`demo-sale-${item.id}`,item_id:item.id,marketplace_listing_id:source?.id??null,sale_channel:action.provider,sale_price:action.amount,currency:"USD",marketplace_fees:null,shipping_cost:null,sold_at:action.now,created_at:action.now,source_connection_id:null,source_event_id:null});
    for(const l of item.marketplace_listings) {
      if(l===source){l.status="sold";l.delisting_status="none";continue;}
      if(l.status!=="live")continue;
      if(l.manual_published_at){l.delisting_status="required";l.delisting_error="Demo manual removal required.";}
      else if(l.marketplace==="depop"){l.delisting_status="error";l.delisting_error="Simulated delisting failure. Retry this destination.";}
      else {l.status="delisted";l.delisting_status="succeeded";}
    }
    log(`Simulated sale of ${item.title}. Review remaining removal tasks.`);
  }
  if(action.type==="remove") {
    const l=item.marketplace_listings.find(l=>l.id===action.listingId);if(!l||!["required","pending","error"].includes(l.delisting_status))throw new Error("No pending removal task.");
    l.status="delisted";l.delisting_status="succeeded";l.delisting_error=null;if(l.manual_published_at)l.manual_removed_at=action.now;log(`Simulated ${l.manual_published_at?"manual confirmation":"provider retry"}: ${l.marketplace} removed.`);
  }
  if(action.type==="archive"){item.status="archived";for(const l of item.marketplace_listings)if(l.status==="live"){l.delisting_status="required";l.delisting_error="Archived in demo; external removal simulated separately.";}log(`Archived ${item.title} in demo.`);}
  return next;
}
