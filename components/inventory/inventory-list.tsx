import Link from "next/link";
import type { InventoryView } from "@/lib/inventory/queries";
import { date, marketplaceKey, money, statusLabels } from "@/lib/inventory/presentation";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { StatusBadge } from "@/components/status-badge";
import { ItemPhoto } from "./item-photo";
import { confirmationLabel } from "@/lib/manual/marketplaces";

export function InventoryList({ items,basePath="",selectable=false }: { items: InventoryView[];basePath?:string;selectable?:boolean }) {
  if (!items.length) return <div className="p-8"><p className="text-base font-medium">No items to show</p><p className="mt-2 text-sm text-muted-foreground">Try another filter, or create a master item to prepare your first listings.</p><Link className="mt-5 inline-block text-sm font-medium text-brand underline" href={`${basePath}/create-listing`}>Create listing</Link></div>;
  return <div className="divide-y divide-border">{items.map(item => <article key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
    <div className="flex min-w-0 flex-1 items-center gap-4">{selectable?<input type="checkbox" name="items" value={item.id} aria-label={`Select ${item.title} for marketplace import`} disabled={item.status==="sold"||item.status==="archived"||item.deletion_pending} className="size-4 shrink-0 accent-brand"/>:null}<ItemPhoto url={item.photos[0]?.url} title={item.title} unavailable={item.photos.length > 0} /><div className="min-w-0"><Link className="break-words text-sm font-semibold text-foreground hover:text-brand hover:underline" href={`${basePath}/inventory/${item.id}`}>{item.title}</Link><p className="mt-1 text-sm text-muted-foreground">{[item.brand, item.size, item.sku].filter(Boolean).join(" · ") || "Product details not added"}</p><p className="mt-1 text-xs text-muted-foreground">Updated {date(item.updated_at)}</p></div></div>
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-4 sm:w-[45%]">
      <div className="space-y-2 text-xs">{item.marketplace_listings.length ? item.marketplace_listings.map(listing => <p key={listing.id} title={basePath?"Simulated demo listing":confirmationLabel(listing)}><MarketplaceIdentity id={marketplaceKey(listing.marketplace)} compact /> <span className={listing.missing_fields.length || listing.status === "error"||["required","pending","error"].includes(listing.delisting_status) ? "text-amber-800" : "text-muted-foreground"}>· {statusLabels[listing.status]}{["required","pending","error"].includes(listing.delisting_status)?" · Remove listing":listing.missing_fields.length ? " · Needs details" :listing.manual_published_at&&!listing.connection_id?" · User confirmed":""}</span></p>) : <p className="text-muted-foreground">No marketplaces selected</p>}</div>
      <div className="shrink-0 text-right"><StatusBadge status={statusLabels[item.status]} />{item.deletion_pending?<p className="mt-1 text-xs text-red-700">Deletion pending · retry from item</p>:null}<p className="mt-2 text-sm font-medium">{money(item.default_price)}</p></div>
    </div>
  </article>)}</div>;
}
