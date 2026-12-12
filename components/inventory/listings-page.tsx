import Link from "next/link";
import { getListings, pageNumber } from "@/lib/inventory/records";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { marketplaceKey,statusLabels } from "@/lib/inventory/presentation";
import { ItemPhoto } from "./item-photo";
import { RecordPagination } from "./record-pagination";
import { confirmationLabel,listingUrl } from "@/lib/manual/marketplaces";
import { RemovalTaskList } from "./removal-task-list";

export async function ListingsPageContent({view,pageValue}:{view:"all"|"live"|"missing"|"errors"|"removals";pageValue?:string}) {
  const page=pageNumber(pageValue); const {rows,count,itemPagination}=await getListings(view,page);
  const href=view==="all"?"/listings":`/listings/${view}`;
  return <div className="mx-auto max-w-[1400px] space-y-6">
    <PageHeader title={view==="removals"?"Removal tasks":"Listings"} description="Prepared, published, or waiting for a next step. Manual confirmations and API-confirmed results are identified separately." />
    <nav aria-label="Listing views" className="tabs">{[["All listings","/listings"],["Live","/listings/live"],["Missing","/listings/missing"],["Errors","/listings/errors"],["Removal tasks","/listings/removals"]].map(([label,path])=><Link aria-current={href===path?"page":undefined} key={path} href={path}>{label}</Link>)}</nav>
    {view==="missing"?<p className="text-sm leading-6 text-muted-foreground">Selected destinations without a stored Live listing. Ready is internal preparation. A user-confirmed Live listing is not called missing because its saved preparation details are incomplete.</p>:null}
    <section className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {view==="removals"?<RemovalTaskList rows={rows}/>:!rows.length?<div className="p-6"><p className="text-sm font-medium">No listings need a next step here</p><p className="mt-2 text-sm text-muted-foreground">{itemPagination?"No missing destinations on this inventory page. Check other pages if available.":"Choose another view or prepare a listing from an inventory item."}</p><Link href="/inventory" className="mt-4 inline-block text-sm text-brand underline">Open inventory</Link></div>:rows.map(({item,listing,marketplace})=><article key={`${item.id}:${marketplace}`} className="space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><ItemPhoto url={item.photos[0]?.url} title={item.title} /><div className="min-w-0"><Link href={`/inventory/${item.id}`} className="break-words text-sm font-semibold text-brand hover:underline">{item.title}</Link><div className="mt-1 text-xs"><MarketplaceIdentity id={marketplaceKey(marketplace)} /></div></div></div>{listing?<StatusBadge status={statusLabels[listing.status]} />:<span className="text-xs font-medium text-amber-800">No listing record</span>}</div>
        <p className="text-sm text-muted-foreground">{listing?confirmationLabel(listing):"Selected destination · no listing record"}</p>
        {listing&&listingUrl(listing)?<a href={listingUrl(listing)!} target="_blank" rel="noreferrer" className="inline-block text-sm text-brand underline">Open listing</a>:null}
        {listing?.missing_fields.length?<p className="text-xs text-amber-800">Missing information: {listing.missing_fields.join(", ")}</p>:null}
        {listing?.error_message?<p className="whitespace-pre-wrap break-words text-sm text-red-700">{listing.error_message}</p>:view==="errors"?<p className="text-sm text-red-700">Review the operation details below, then retry from the item page.</p>:null}
        {listing?.sync_error?<p className="text-xs text-red-700">Synchronization: {listing.sync_error}</p>:null}
        {listing && ["required","pending","error"].includes(listing.delisting_status)?<p className="text-xs text-amber-900">Delisting {listing.delisting_status}: {listing.delisting_error||"External removal has not been confirmed."}</p>:null}
        {!item.deletion_pending?<Link href={`/inventory/${item.id}`} className="inline-block text-sm font-medium text-brand underline">Review listing and next steps</Link>:null}
      </article>)}
    </section>
    <RecordPagination page={page} count={count} href={href} itemPagination={itemPagination} />
  </div>;
}
