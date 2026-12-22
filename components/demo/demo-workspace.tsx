"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WorkspaceFrame } from "@/components/workspace-frame";
import { PageHeader } from "@/components/page-header";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { InventoryList } from "@/components/inventory/inventory-list";
import { ItemPhoto } from "@/components/inventory/item-photo";
import { ListingWorkflow } from "@/components/listing/listing-workflow";
import { primaryButton,secondaryButton } from "@/components/listing/form-fields";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { marketplaceKey,money,statusLabels } from "@/lib/inventory/presentation";
import { useDemo } from "@/lib/demo/store";
import { seedDemo, type DemoAction,type DemoItem } from "@/lib/demo/model";
import { manualMarketplaces } from "@/lib/manual/marketplaces";
import type { Marketplace } from "@/lib/supabase/database.types";
import type { LocalPhoto } from "@/lib/listing/types";
import { DemoInventory } from "./demo-inventory";
import { DemoRemovalTask } from "./demo-removal-task";
import { DemoListingCards } from "./demo-listing-cards";
import { photoArchive,orderedPhotoName } from "@/lib/photos/archive";

function photoUrl(photo:LocalPhoto):Promise<string>{if(!photo.file)return Promise.resolve(photo.url);return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Could not read this demo photo."));reader.readAsDataURL(photo.file!);});}
const example = seedDemo().items[0];

function download(bytes:Uint8Array,name:string){const url=URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer])),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function DemoWorkspace({path,search}:{path:string[];search:Record<string,string|undefined>}) {
  const {state,dispatch,reset}=useDemo(),router=useRouter(),[notice,setNotice]=useState(""),[saleItem,setSaleItem]=useState<string|null>(null),[downloading,setDownloading]=useState(false);
  const section=path[0]??"dashboard",item=state.items.find(i=>i.id===path[1]),now=()=>new Date().toISOString();
  function run(action:DemoAction){try{dispatch(action);setNotice("Demo updated in this browser. No real operation was performed.");}catch(error){setNotice(error instanceof Error?error.message:"Demo action failed.");}}
  const pending=state.items.flatMap(item=>item.marketplace_listings.filter(l=>["required","pending","error"].includes(l.delisting_status)).map(listing=>({item,listing})));
  const counts={active:state.items.filter(i=>i.status==="active").length,draft:state.items.filter(i=>i.status==="draft").length,draftListings:state.items.filter(i=>["active","draft"].includes(i.status)).flatMap(i=>i.marketplace_listings).filter(l=>["draft","ready"].includes(l.status)).length,sold:state.items.filter(i=>i.status==="sold").length,attention:state.items.flatMap(i=>i.marketplace_listings).filter(l=>l.status==="error"||l.missing_fields.length||["required","pending","error"].includes(l.delisting_status)).length};
  function activity(){return <section className="panel"><div className="panel-heading"><h2 className="text-sm font-semibold">Demo activity</h2></div><ol className="divide-y divide-border px-5">{state.activity.map((a,i)=><li key={`${a}-${i}`} className="py-3 text-sm leading-6 text-muted-foreground">{a}</li>)}</ol></section>;}
  async function archivePhotos(item: DemoItem) {
    setDownloading(true);
    try {
      const files = [];
      for (const [index, photo] of item.photos.entries()) {
        const url = photo.url ?? "";
        const localUpload = url.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        let bytes: Uint8Array;
        if (localUpload) {
          bytes = Uint8Array.from(atob(localUpload[1]), character => character.charCodeAt(0));
        } else {
          if (!/^\/demo\/[a-z-]+\.jpg$/.test(url)) throw new Error("Invalid demo image.");
          const response = await fetch(url);
          if (!response.ok) throw new Error("Could not load this demo photo.");
          bytes = new Uint8Array(await response.arrayBuffer());
        }
        files.push({ name: orderedPhotoName(index, url), bytes });
      }
      download(photoArchive(files), "demo-ordered-photos.zip");
      setNotice("Downloaded fictional demo photos in order.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  }
  const heading=(title:string,description:string,create=false)=><PageHeader title={title} description={description} action={create?<Link href="/demo/create-listing" className={primaryButton}>Create sample listing</Link>:undefined}/>;
  let body:React.ReactNode;
  if(section==="create-listing"||section==="inventory"&&item&&path[2]==="edit") {
    const id=item?.id;
    body=<ListingWorkflow key={item?.id??"create"} initial={item?{id:item.id,revision:item.revision,form:item.form,photos:item.photos.map(p=>({id:p.id,name:p.storage_path||"Demo photo",url:p.url!})),listings:item.marketplace_listings}:undefined} demo={{example:example.form,photos:[{id:"sample-photo",name:"Category reference photo",url:example.photos[0].url!}],onSave:async(form,photos)=>{const urls=await Promise.all(photos.map(photoUrl)),savedId=id??`sample-${crypto.randomUUID()}`;dispatch({type:"save",id:savedId,form,photos:urls,now:now()});setNotice("Demo listing saved locally. Try simulated publishing below.");router.push(`/demo/inventory/${savedId}`);}}}/>;
  } else if(section==="inventory"&&item) {
    body=<div className="space-y-6">{heading(item.title,`${item.sku??"Sample item"} · Fictional demo inventory`)}<div className="flex flex-wrap gap-3"><Link href={`/demo/inventory/${item.id}/edit`} className={secondaryButton}>Edit sample listing</Link><button disabled={Boolean(item.sold_at)||item.status==="archived"} className={primaryButton} onClick={()=>run({type:"publish",id:item.id,now:now()})}>Simulate publishing / retry</button><button disabled={Boolean(item.sold_at)} className={secondaryButton} onClick={()=>setSaleItem(item.id)}>Simulate sale</button><button disabled={item.status==="archived"} className={secondaryButton} onClick={()=>{if(window.confirm("Archive this demo item and keep its removal tasks?"))run({type:"archive",id:item.id,now:now()});}}>Archive</button><button className={secondaryButton} onClick={()=>{if(window.confirm("Permanently delete this demo item? Unresolved listings must be removed first.")){try{dispatch({type:"delete",id:item.id});router.push("/demo/inventory");}catch(error){setNotice(error instanceof Error?error.message:"Delete failed.");}}}}>Delete</button></div><div className="grid gap-5 sm:grid-cols-[minmax(0,280px)_1fr]"><ItemPhoto large url={item.photos[0]?.url} title={item.title}/><div className="panel space-y-4 p-5"><p className="text-xs text-muted-foreground">Master item · {statusLabels[item.status]}</p><p className="text-xl font-semibold">{money(item.default_price)}</p><p className="text-sm leading-7 text-muted-foreground">{item.description}</p><p className="text-sm">{item.size} · {item.condition?.replaceAll("_"," ")}</p><button className={secondaryButton} disabled={downloading || !item.photos.length} onClick={()=>archivePhotos(item)}>{downloading ? "Preparing photos…" : "Download ordered demo photos"}</button></div></div>{<DemoListingCards item={item} run={run} notify={setNotice}/>}</div>;
  } else if(section==="inventory" && (!path[1] || ["drafts", "sold", "archived"].includes(path[1]))) {
    body=<DemoInventory state={state} view={path[1]} search={search}/>;
  } else if(section==="listings") {
    const view=path[1]??"all";
    const rows=state.items.flatMap(item=>item.marketplace_listings.map(listing=>({item,listing}))).filter(({listing:l})=>view==="live"?l.status==="live":view==="missing"?["draft","ready"].includes(l.status):view==="errors"?l.status==="error"||l.delisting_status==="error":view==="removals"?["required","pending","error"].includes(l.delisting_status):true);
    body=<div className="space-y-6">{heading(view==="removals"?"Removal tasks":"Listings","Every status on this page is simulated.")}<nav className="tabs" aria-label="Listing views">{["all","live","missing","errors","removals"].map(v=><Link key={v} href={`/demo/listings${v==="all"?"":`/${v}`}`} aria-current={view===v?"page":undefined}>{v[0].toUpperCase()+v.slice(1)}</Link>)}</nav><section className="panel">{rows.length?rows.map(({item,listing})=>view==="removals"?<DemoRemovalTask key={listing.id} item={item} listing={listing} run={run}/>:<div key={listing.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-border p-5"><div><Link href={`/demo/inventory/${item.id}`} className="text-sm font-medium">{item.title}</Link><p className="mt-2 text-xs"><MarketplaceIdentity id={marketplaceKey(listing.marketplace)}/></p></div><p className="text-sm text-muted-foreground">{statusLabels[listing.status]} · {listing.manual_published_at?"Simulated manual":"Simulated"}</p>{listing.error_message?<p className="w-full text-sm text-red-700">{listing.error_message}</p>:null}</div>):<p className="p-6 text-sm text-muted-foreground">No simulated listings match this view.</p>}</section></div>;
  } else if(section==="marketplaces")body=<div className="space-y-6">{heading("Marketplaces","Fictional demo connection states. No accounts are connected.")}<div className="marketplace-directory">{Object.entries(manualMarketplaces).map(([provider,m])=><section key={provider} className="panel space-y-4 p-5"><MarketplaceIdentity id={marketplaceKey(provider as Marketplace)}/><p className="text-sm text-muted-foreground">{["poshmark","grailed"].includes(provider)?"Simulated manual preparation and removal tasks.":"Simulated publishing, sales and delisting. No real API access."}</p><Link href="/demo/create-listing" className="inline-block text-sm font-medium text-brand">Prepare a {m.name} listing</Link></section>)}</div></div>;
  else if(section==="sales")body=<div className="space-y-6">{heading("Sales","Fictional sale records. No real orders or payments.")}<section className="panel divide-y divide-border">{state.sales.length?state.sales.map(s=>{const item=state.items.find(i=>i.id===s.item_id);return <div key={s.id} className="flex flex-wrap justify-between gap-4 p-5"><Link href={`/demo/inventory/${s.item_id}`} className="text-sm font-medium">{item?.title??"Demo item"}</Link><p className="text-sm">{money(s.sale_price)} · {s.sale_channel.replaceAll("_"," ")} · Simulated</p></div>;}):<p className="p-6 text-sm text-muted-foreground">Simulate a sale from an item page to see it here.</p>}</section><section className="panel"><div className="panel-heading"><h2 className="text-sm font-semibold">Remaining removal tasks</h2></div>{pending.length?pending.map(({item,listing})=><DemoRemovalTask key={listing.id} item={item} listing={listing} run={run}/>):<p className="p-5 text-sm text-muted-foreground">No pending demo removals.</p>}</section></div>;
  else if(section==="settings")body=<div className="space-y-6">{heading("Demo settings","This workspace is browser-local and separate from any signed-in account.")}<section className="panel space-y-4 p-5"><h2 className="font-semibold">Start again</h2><p className="text-sm leading-6 text-muted-foreground">Reset replaces fictional inventory, sample photos, sales, and activity in this browser. Real inventory is never affected.</p><button className={secondaryButton} onClick={()=>{if(window.confirm("Reset all demo activity in this browser?")){try{reset();setNotice("Demo reset.");router.push("/demo");}catch(error){setNotice(error instanceof Error?error.message:"Reset failed.");}}}}>Reset Demo</button><p><Link prefetch={false} href="/sign-up" className="text-sm text-brand underline">Workspace access</Link></p></section></div>;
  else if(section==="dashboard")body=<div className="space-y-6">{heading("Dashboard","A working example of a reseller’s day. All records and actions are fictional.",true)}<DashboardStats counts={counts}/><div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]"><div className="space-y-6"><section className="panel overflow-hidden"><div className="panel-heading"><h2 className="text-base font-semibold">Recent inventory</h2><Link href="/demo/inventory" className="text-sm text-brand">View inventory</Link></div><InventoryList items={state.items.slice(0,4)} basePath="/demo"/></section><section className="panel"><div className="panel-heading"><h2 className="text-base font-semibold">Pending removals</h2><span className="text-sm text-muted-foreground">{pending.length} tasks</span></div>{pending.map(({item,listing})=><DemoRemovalTask key={listing.id} item={item} listing={listing} run={run}/>)}{!pending.length?<p className="p-5 text-sm text-muted-foreground">All demo removal tasks are complete.</p>:null}</section></div><div className="space-y-6"><section className="panel space-y-3 p-5"><h2 className="font-semibold">Try a complete workflow</h2><p className="text-sm leading-6 text-muted-foreground">Open the Santa Croce bag, customize a marketplace price, then simulate publishing. Depop fails once so you can retry. Simulate a sale to see automatic and manual removals.</p><Link href="/demo/inventory/bag" className="inline-block text-sm font-medium text-brand">Open the sample bag</Link></section>{activity()}</div></div></div>;
  else body=<section className="panel space-y-4 p-6"><h1 className="text-xl font-semibold">Demo page not found</h1><Link href="/demo" className="text-sm text-brand underline">Open demo dashboard</Link></section>;
  return <WorkspaceFrame demo basePath="/demo" email="Demo" footer={<Link className="text-sm font-medium text-brand" prefetch={false} href="/sign-up">Workspace access</Link>}><div className="demo-notice"><p className="text-sm text-brand"><strong>Interactive demo</strong> · Browser-local data. All publishing, sales, and removals are simulated. Photos illustrate sample categories.</p><button className="text-sm font-medium text-brand underline" onClick={()=>{if(window.confirm("Reset this demo? Real account data is unaffected.")){try{reset();setNotice("Demo reset.");router.push("/demo");}catch(error){setNotice(error instanceof Error?error.message:"Reset failed.");}}}}>Reset Demo</button></div>{notice?<p role="status" className="mb-5 rounded-md border border-border bg-surface p-4 text-sm">{notice}</p>:null}{saleItem?<section className="panel mb-6 p-5"><h2 className="text-base font-semibold">Simulate a sale</h2><form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);run({type:"sale",id:saleItem,provider:String(data.get("source")) as Marketplace|"local_pickup",amount:Number(data.get("amount")),now:now()});setSaleItem(null);}}><label className="text-sm">Sale channel<select className="control mt-1 block" name="source"><option value="local_pickup">Local / in person</option>{state.items.find(i=>i.id===saleItem)?.marketplace_listings.map(l=><option key={l.id} value={l.marketplace}>{manualMarketplaces[l.marketplace].name}</option>)}</select></label><label className="text-sm">Sale price (USD)<input className="control mt-1 block" type="number" min="0" step="0.01" required name="amount" defaultValue={state.items.find(i=>i.id===saleItem)?.default_price??""}/></label><button className={primaryButton}>Confirm simulated sale</button><button type="button" className={secondaryButton} onClick={()=>setSaleItem(null)}>Cancel</button></form></section>:null}{body}</WorkspaceFrame>;
}
