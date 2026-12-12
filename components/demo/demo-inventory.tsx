import Link from "next/link";
import type { DemoState } from "@/lib/demo/model";
import { inventoryFilters } from "@/lib/inventory/filters";
import { PageHeader } from "@/components/page-header";
import { InventoryToolbar } from "@/components/inventory/inventory-toolbar";
import { InventoryList } from "@/components/inventory/inventory-list";
import { primaryButton } from "@/components/listing/form-fields";

export function DemoInventory({state,view,search}:{state:DemoState;view?:string;search:Record<string,string|undefined>}) {
  const filters=inventoryFilters(search);
  const visible=state.items.filter(item=>{
    const statusMatches=view==="drafts"?item.status==="draft":view==="sold"?item.status==="sold":view==="archived"?item.status==="archived":item.status!=="archived";
    return statusMatches&&(!filters.q||`${item.title} ${item.brand} ${item.sku}`.toLowerCase().includes(filters.q.toLowerCase()))&&(!filters.category||item.category===filters.category)&&(!filters.marketplace||item.selected_marketplaces.includes(filters.marketplace));
  }).sort((a,b)=>{
    if(filters.sort==="title")return a.title.localeCompare(b.title);
    if(filters.sort==="price-asc")return (a.default_price??0)-(b.default_price??0);
    if(filters.sort==="price-desc")return (b.default_price??0)-(a.default_price??0);
    const key=filters.sort==="updated"?"updated_at":"created_at";
    return b[key].localeCompare(a[key]);
  });
  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description={`${visible.length} fictional items in this view.`} action={<Link href="/demo/create-listing" className={primaryButton}>Create sample listing</Link>}/>
      <nav className="tabs" aria-label="Inventory views">
        {[["All items",""],["Drafts","/drafts"],["Sold","/sold"],["Archived","/archived"]].map(([label,suffix])=>(
          <Link key={label} href={`/demo/inventory${suffix}`} aria-current={(view??"")===suffix.slice(1)?"page":undefined}>{label}</Link>
        ))}
      </nav>
      <InventoryToolbar filters={filters} action={`/demo/inventory${view?`/${view}`:""}`}/>
      <section className="panel overflow-hidden"><InventoryList items={visible} basePath="/demo"/></section>
    </div>
  );
}
