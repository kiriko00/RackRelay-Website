import Link from "next/link";
import Image from "next/image";
import { seedDemo } from "@/lib/demo/model";
import { InventoryList } from "@/components/inventory/inventory-list";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { StatusBadge } from "@/components/status-badge";
import { marketplaceKey,money } from "@/lib/inventory/presentation";

export function PreparedItemPreview() {
  const item=seedDemo().items.find(item=>item.id==="bag")!;
  return <div className="prepared-item"><div className="prepared-photograph"><Image src={item.photos[0].url!} alt="Woven leather shoulder bag from the fictional demo inventory" fill unoptimized loading="eager" sizes="(max-width: 767px) 100vw, 42vw"/><span className="photo-index">01 / Master item</span></div><div className="prepared-record"><div className="prepared-record-heading"><span className="font-mono">{item.sku}</span><span>Fictional product preview</span></div><h2>{item.title}</h2><div className="prepared-item-facts"><span>{item.brand} · {item.size}</span><span>{money(item.default_price)}</span></div><p className="prepared-description">{item.description}</p><div className="prepared-listings"><div className="prepared-listing-label"><span>Destination</span><span>Prepared price</span></div>{item.marketplace_listings.map(listing=><div key={listing.id} className="prepared-listing-row"><MarketplaceIdentity compact id={marketplaceKey(listing.marketplace)}/><span>{money(listing.price_override??item.default_price)}</span><StatusBadge status="Ready"/></div>)}</div><Link href="/demo/inventory/bag" className="text-link">Open this item in the demo <span aria-hidden="true">↗</span></Link><p className="prepared-disclosure">Prepared inside Crosslisting. Nothing published externally.</p></div></div>;
}
export function WorkspacePreview() {
  const items=seedDemo().items.slice(0,3);
  return <div className="product-window"><div className="product-window-header"><span>Crosslisting / Inventory</span><span>Fictional demo records</span></div><div className="product-window-title"><h3>All items</h3><span>{items.length} items shown</span></div><InventoryList items={items} basePath="/demo"/></div>;
}
