import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { InventoryList } from "./inventory-list";
import { getInventory } from "@/lib/inventory/queries";
import type { ItemStatus } from "@/lib/supabase/database.types";
import { primaryButton, secondaryButton } from "@/components/listing/form-fields";
import { inventoryFilters } from "@/lib/inventory/filters";
import { InventoryToolbar } from "./inventory-toolbar";

export async function InventoryPageContent({ status, pageValue,search={} }: { status?: ItemStatus; pageValue?: string;search?:Record<string,string|undefined> }) {
  const page = pageValue && /^\d+$/.test(pageValue) ? Math.min(100000, Math.max(1, Number(pageValue))) : 1;
  const filters=inventoryFilters(search);
  const { items, count } = await getInventory(status, page,24,false,filters);
  const query=new URLSearchParams(Object.entries(filters).filter(([,v])=>Boolean(v))).toString();
  const base = status === "draft" ? "/inventory/drafts" : status === "sold" ? "/inventory/sold" : status==="archived"?"/inventory/archived":"/inventory";
  return <div className="mx-auto max-w-[1480px] space-y-6">
    <PageHeader title="Inventory" description={`${count} ${count===1?"item":"items"} · Your source of truth across every marketplace.`} action={<div className="flex flex-wrap gap-2"><Link href="/inventory/import" className={secondaryButton}>Import from browser</Link><Link href="/create-listing" className={primaryButton}>Create listing</Link></div>} />
    <nav aria-label="Inventory views" className="tabs">{[["All items","/inventory"],["Drafts","/inventory/drafts"],["Sold","/inventory/sold"],["Archived","/inventory/archived"]].map(([label,href])=><Link key={href} href={href} aria-current={base===href?"page":undefined}>{label}</Link>)}</nav>
    <InventoryToolbar filters={filters} action={base}/>
    <form action="/inventory/export" method="get" className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Select items on this page to prepare an eBay, Depop or eligible Poshmark import. Up to 24 items per export.</p><button type="submit" className={secondaryButton}>Prepare selected listings</button></div><div className="overflow-hidden rounded-lg border border-border bg-surface"><InventoryList items={items} selectable /></div></form>
    {count > 24 || page > 1 ? <nav aria-label="Inventory pages" className="flex items-center justify-between text-sm"><span>Page {page} of {Math.max(1, Math.ceil(count / 24))}</span><div className="flex gap-4">{page > 1 ? <Link className="text-brand underline" href={`${base}?${query}&page=${page - 1}`}>Previous</Link> : null}{page * 24 < count ? <Link className="text-brand underline" href={`${base}?${query}&page=${page + 1}`}>Next</Link> : null}</div></nav> : null}
  </div>;
}
