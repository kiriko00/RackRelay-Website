"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { marketplaces } from "@/lib/listing/config";
import type { MarketplaceId } from "@/lib/listing/types";
import { MarketplaceIdentity } from "./marketplace-identity";
import { primaryButton,secondaryButton } from "./listing/form-fields";
import { PageHeader } from "./page-header";
export function Onboarding({owner,initial=[]}:{owner:string;initial?:MarketplaceId[]}) {
  const [selected,setSelected]=useState<MarketplaceId[]>(initial),router=useRouter();
  return <div className="mx-auto max-w-3xl space-y-6"><PageHeader title="Make this workspace yours" description="A quick, optional start. You can change your destinations on every item."/><section className="panel space-y-6 p-6"><div><h2 className="text-lg font-semibold">Where do you sell?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">These become suggested destinations on this browser. Selection does not connect an account. Manual preparation works for every destination; automation needs authorized access and setup.</p></div><div className="grid gap-3 sm:grid-cols-2">{marketplaces.map(m=><label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-md border p-4 ${selected.includes(m.id)?"border-brand bg-brand-subtle":"border-border"}`}><input className="size-4 accent-brand" type="checkbox" checked={selected.includes(m.id)} onChange={()=>setSelected(previous=>previous.includes(m.id)?previous.filter(id=>id!==m.id):[...previous,m.id])}/><MarketplaceIdentity id={m.id}/></label>)}</div><div className="border-t border-border pt-5"><h3 className="text-sm font-semibold">Your first item starts with the product.</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Add a title and save a draft. Build up photos, product information and pricing, then tailor each marketplace listing. After a sale, your remaining removal tasks stay visible.</p></div><div className="flex flex-wrap gap-3"><button className={primaryButton} onClick={()=>{document.cookie=`crosslisting-preferences=${encodeURIComponent(JSON.stringify({owner,marketplaces:selected}))}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;router.push("/create-listing");router.refresh();}}>Save choices & create first item</button><Link className={secondaryButton} href="/dashboard">Skip for now</Link></div></section></div>;
}
