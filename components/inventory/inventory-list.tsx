import Link from "next/link";
import type { InventoryView } from "@/lib/inventory/types";
import { date, marketplaceKey, money, statusLabels } from "@/lib/inventory/presentation";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { StatusBadge } from "@/components/status-badge";
import { ItemPhoto } from "./item-photo";
import { confirmationLabel } from "@/lib/manual/marketplaces";

export function InventoryList({ items,basePath="",selectable=false }: { items: InventoryView[];basePath?:string;selectable?:boolean }) {
  if (!items.length) return <div className="p-8"><p className="text-base font-medium">No items to show</p><p className="mt-2 text-sm text-muted-foreground">Try another filter, or create a master item to prepare your first listings.</p><Link className="mt-5 inline-block text-sm font-medium text-brand underline" href={`${basePath}/create-listing`}>Create listing</Link></div>;
  return <table role="table" className="inventory-table"><caption className="sr-only">Inventory items and their marketplace listings</caption><thead role="rowgroup"><tr role="row">{selectable?<th scope="col"><span className="sr-only">Select items</span></th>:null}<th scope="col">Product</th><th scope="col">Marketplace listings</th><th scope="col">Inventory state</th><th scope="col" className="text-right">Asking price</th></tr></thead><tbody role="rowgroup">{items.map(item=><tr role="row" key={item.id}>
    {selectable?<td className="selection-cell"><input type="checkbox" name="items" value={item.id} aria-label={`Select ${item.title} for marketplace import`} disabled={item.status==="sold"||item.status==="archived"||item.deletion_pending} className="size-4 accent-brand"/></td>:null}
    <td className="product-cell"><div className="inventory-product"><ItemPhoto url={item.photos[0]?.url} title={item.title} unavailable={item.photos.length>0}/><div className="min-w-0"><Link className="item-title break-words hover:text-brand hover:underline" href={`${basePath}/inventory/${item.id}`}>{item.title}</Link><p className="item-meta">{[item.brand,item.size].filter(Boolean).join(" · ")||"Details not added"}</p><p className="item-meta"><span className="font-mono">{item.sku||"No SKU"}</span> · {date(item.updated_at)}</p></div></div></td>
    <td className="channels-cell"><div className="inventory-channels">{item.marketplace_listings.length?item.marketplace_listings.map(listing=><div className="inventory-channel" key={listing.id} title={basePath?"Simulated demo listing":confirmationLabel(listing)}><MarketplaceIdentity id={marketplaceKey(listing.marketplace)} compact/><span className={listing.missing_fields.length||listing.status==="error"||["required","pending","error"].includes(listing.delisting_status)?"text-amber-800":"text-muted-foreground"}>{statusLabels[listing.status]}{["required","pending","error"].includes(listing.delisting_status)?" · Remove listing":listing.missing_fields.length?" · Needs details":listing.manual_published_at&&!listing.connection_id?" · User confirmed":""}</span></div>):<p className="text-muted-foreground">No destinations selected</p>}</div></td>
    <td className="status-cell"><StatusBadge status={statusLabels[item.status]}/>{item.deletion_pending?<p className="mt-1 text-xs text-red-700">Deletion pending · retry from item</p>:null}</td>
    <td className="price-cell text-right"><span className="inventory-price">{money(item.default_price)}</span></td>
  </tr>)}</tbody></table>;
}
