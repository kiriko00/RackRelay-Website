import Link from "next/link";
import type { InventoryView } from "@/lib/inventory/queries";
import type { MarketplaceListing } from "@/lib/supabase/database.types";
import { listingUrl,manualMarketplaces } from "@/lib/manual/marketplaces";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { marketplaceKey } from "@/lib/inventory/presentation";
import { ManualRemoval } from "@/components/marketplaces/manual-listing";
import { MarketplaceAction } from "@/components/marketplaces/marketplace-action";
export function RemovalTaskList({rows}:{rows:{item:InventoryView;listing:MarketplaceListing|null}[]}) {
  if(!rows.length)return <div className="p-5"><p className="text-sm font-medium">No pending removal tasks</p><p className="mt-1 text-sm text-muted-foreground">After a sale or archive, unresolved listings appear here until removal is confirmed.</p></div>;
  return <div className="divide-y divide-border">{rows.map(({item,listing:l})=>{
    if(!l)return null;const url=listingUrl(l);
    return <article key={l.id} className="space-y-3 p-5"><div className="flex flex-wrap justify-between gap-3"><Link href={`/inventory/${item.id}`} className="text-sm font-semibold hover:text-brand">{item.title}</Link><MarketplaceIdentity id={marketplaceKey(l.marketplace)} compact/></div><p className="text-sm text-amber-900">{l.connection_id?`API removal ${l.delisting_status}`:"Manual check required"} · {l.delisting_error||"Removal is not confirmed."}</p>{url?<a href={url} className="inline-block text-sm font-medium text-brand underline" target="_blank" rel="noreferrer">Open listing</a>:<a href={manualMarketplaces[l.marketplace].url} target="_blank" rel="noreferrer" className="inline-block text-sm font-medium text-brand underline">Open marketplace to verify</a>}{!l.connection_id?<ManualRemoval listing={l}/>:<MarketplaceAction label="Retry authorized delisting" payload={{action:"retryDelisting",listingId:l.id}}/>}</article>;
  })}</div>;
}
