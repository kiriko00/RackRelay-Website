import { MarketplaceAction } from "./marketplace-action";
import { ManualListing } from "./manual-listing";
import { connectionViews } from "@/lib/connectors/server/views";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { marketplaceKey } from "@/lib/inventory/presentation";
import { providerReview } from "@/lib/connectors/server/operations";
import { authorizeMarketplaceUser } from "@/lib/connectors/server/authorization";
import type { InventoryItem,MarketplaceListing } from "@/lib/supabase/database.types";

export async function ItemMarketplaceControls({item,listings}:{item:InventoryItem;listings:MarketplaceListing[]}) {
  const views=await connectionViews();
  const actor=await authorizeMarketplaceUser();
  const reviews=await Promise.all(listings.map(async listing=>{
    try{return await providerReview(actor,listing.id);}catch{return {state:"Provider access unavailable",issues:["Configure server integration storage and apply the migration before publishing."]};}
  }));
  const eligible=!item.sold_at&&item.status!=="archived"&&!item.deletion_pending;
  return <section className="rounded-lg border border-border bg-surface">
    <div className="space-y-3 border-b border-border p-5"><h2 className="text-sm font-semibold">Marketplace operations</h2><p className="text-xs leading-5 text-muted-foreground">Saving is local inventory persistence. The actions below send real requests to configured providers. Production publishing/activation may incur marketplace fees. Outcomes are independent; partial failure does not undo successful destinations.</p><div className="flex flex-wrap gap-3">{eligible?<><MarketplaceAction label="Publish ready listings" confirm payload={{action:"publishItem",itemId:item.id}}/><MarketplaceAction label="Push listing updates" confirm payload={{action:"updateItem",itemId:item.id}}/></>:null}<MarketplaceAction label="Reconcile external statuses" payload={{action:"statusItem",itemId:item.id}}/><MarketplaceAction label="Sync marketplaces" payload={{action:"sync"}}/></div></div>
    <div className="divide-y divide-border">{listings.map((listing,index)=>{const view=views.find(v=>v.provider===listing.marketplace),review=reviews[index];return <article key={listing.id} className="space-y-3 p-5"><div className="flex flex-wrap justify-between gap-3"><h3 className="text-sm font-medium"><MarketplaceIdentity id={marketplaceKey(listing.marketplace)}/></h3><p className="text-xs">{review.state} · {view?.state}</p></div><ul className="list-inside list-disc text-xs leading-6 text-muted-foreground">{review.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>{listing.external_listing_url?<a href={listing.external_listing_url} target="_blank" rel="noreferrer" className="text-xs text-brand underline">Open external listing ↗</a>:null}{listing.sync_error?<p className="text-xs text-red-700">{listing.sync_error}</p>:null}
      {listing.marketplace==="poshmark"||listing.marketplace==="grailed"?<ManualListing listingId={listing.id} provider={listing.marketplace} title={listing.title_override??item.title} description={listing.description_override??item.description??""} price={listing.price_override??item.default_price}/>:view?.connected?<div className="flex flex-wrap gap-3">{eligible?<MarketplaceAction label={listing.external_listing_id?"Push update":"Publish"} confirm payload={{action:listing.external_listing_id?"update":"publish",listingId:listing.id}}/>:null}<MarketplaceAction label="Check external status" payload={{action:"status",listingId:listing.id}}/>{listing.external_listing_id?<MarketplaceAction label="Delist externally" confirm payload={{action:"delist",listingId:listing.id}}/>:null}</div>:null}
    </article>;})}</div>
  </section>;
}
