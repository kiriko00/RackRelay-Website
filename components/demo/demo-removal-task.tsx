"use client";
import Link from "next/link";
import type { DemoAction,DemoItem } from "@/lib/demo/model";
import type { MarketplaceListing } from "@/lib/supabase/database.types";
import { manualMarketplaces } from "@/lib/manual/marketplaces";
import { secondaryButton } from "@/components/listing/form-fields";

export function DemoRemovalTask({item,listing,run}:{item:DemoItem;listing:MarketplaceListing;run:(action:DemoAction)=>void}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border p-4">
      <div>
        <Link href={`/demo/inventory/${item.id}`} className="text-sm font-medium">{item.title}</Link>
        <p className="mt-1 text-xs text-muted-foreground">
          {manualMarketplaces[listing.marketplace].name} · {listing.manual_published_at?"Manual removal required":"Simulated provider failure"}
        </p>
      </div>
      <button className={secondaryButton} onClick={()=>{
        if(listing.manual_published_at&&!window.confirm("Simulate personally checking and confirming this listing is removed?"))return;
        run({type:"remove",id:item.id,listingId:listing.id,now:new Date().toISOString()});
      }}>
        {listing.manual_published_at?"Confirm simulated removal":"Retry simulated removal"}
      </button>
    </div>
  );
}
