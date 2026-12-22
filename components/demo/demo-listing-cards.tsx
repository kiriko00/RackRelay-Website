"use client";
import Link from "next/link";
import type { DemoAction,DemoItem } from "@/lib/demo/model";
import { marketplaceKey,money,statusLabels } from "@/lib/inventory/presentation";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { secondaryButton } from "@/components/listing/form-fields";
import { DemoRemovalTask } from "./demo-removal-task";

export function DemoListingCards({item,run,notify}:{item:DemoItem;run:(action:DemoAction)=>void;notify:(message:string)=>void}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2 className="text-base font-semibold">Simulated marketplace listings</h2>
        <Link href={`/demo/inventory/${item.id}/edit`} className="text-sm text-brand">Customize</Link>
      </div>
      {item.marketplace_listings.map(listing=>(
        <article key={listing.id} className="space-y-3 border-t border-border p-5">
          <div className="flex flex-wrap justify-between gap-3">
            <MarketplaceIdentity id={marketplaceKey(listing.marketplace)}/>
            <p className="text-xs text-muted-foreground">
              {statusLabels[listing.status]} · {listing.manual_removed_at?"Simulated manual removal":listing.manual_published_at?"Simulated user confirmation":"Simulated provider state"}
            </p>
          </div>
          <p className="text-sm font-medium">{listing.title_override??item.title}</p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{listing.description_override??item.description}</p>
          <p className="text-sm">{money(listing.price_override??item.default_price)}</p>
          {listing.error_message?<p className="text-sm text-red-700">{listing.error_message}</p>:null}
          {listing.missing_fields.length?<p className="text-sm text-amber-800">Missing: {listing.missing_fields.join(", ")}</p>:null}
          <div className="flex flex-wrap gap-3">
            <button className={secondaryButton} onClick={async()=>{
              try {
                await navigator.clipboard.writeText(`${listing.title_override??item.title}\n\n${listing.description_override??item.description}\n\n${money(listing.price_override??item.default_price)}`);
                notify("Copied this fictional demo listing.");
              } catch {notify("Clipboard unavailable. Select and copy the text shown above.");}
            }}>Copy prepared listing</button>
            {!item.sold_at&&["poshmark","grailed"].includes(listing.marketplace)&&listing.status!=="live"?(
              <button className={secondaryButton} onClick={()=>run({type:"manual",id:item.id,listingId:listing.id,now:new Date().toISOString()})}>Simulate manual publication</button>
            ):null}
          </div>
          {["required","pending","error"].includes(listing.delisting_status)?<DemoRemovalTask item={item} listing={listing} run={run}/>:null}
        </article>
      ))}
    </section>
  );
}
