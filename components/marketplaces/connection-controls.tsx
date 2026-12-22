"use client";
import type { ConnectionView } from "@/lib/connectors/views";
import { MarketplaceAction } from "./marketplace-action";
import { secondaryButton } from "@/components/listing/form-fields";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { record } from "@/lib/connectors/contracts";

export function ConnectionControls({view}:{view:ConnectionView}) {
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),router=useRouter();
  async function setup(form:FormData){setBusy(true);setMessage("");try{const response=await fetch("/api/marketplaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setup",provider:view.provider,settings:Object.fromEntries(form.entries())})});const data=record(await response.json());setMessage(response.ok?JSON.stringify(data.result):String(data.error));router.refresh();}catch{setMessage("Setup could not be confirmed");}finally{setBusy(false);}}
  if(!view.canConnect)return <div className="space-y-3"><p className="text-sm leading-6 text-muted-foreground">Manual preparation is available now. Automated operations require authorized provider access and server configuration.</p><details className="text-xs text-muted-foreground"><summary className="font-medium">API setup requirements</summary><p className="mt-2 leading-6">{view.state}. {view.missing.length?`Developer configuration needed: ${view.missing.join(", ")}.`:"Official access must be provisioned first."}</p></details></div>;
  return <div className="space-y-4"><div className="flex flex-wrap gap-3">
    {!view.connected?<MarketplaceAction label={view.provider==="vinted"||view.provider==="facebook_marketplace"?"Verify provisioned access":"Connect"} payload={{action:view.provider==="vinted"||view.provider==="facebook_marketplace"?"provision":"connect",provider:view.provider}}/>:<><MarketplaceAction label="Disconnect" payload={{action:"disconnect",provider:view.provider}}/><MarketplaceAction label="Check seller setup" payload={{action:"setup",provider:view.provider}}/>{view.provider==="depop"||view.provider==="vinted"?<MarketplaceAction label="Register sale webhook" payload={{action:"webhook",provider:view.provider}}/>:null}{view.provider==="vinted"?<MarketplaceAction label="Fetch ontology" payload={{action:"ontology",provider:view.provider}}/>:null}</>}
  </div>
  {view.connected&&view.provider==="ebay"?<details className="text-xs"><summary className="cursor-pointer font-medium">Choose seller location and policies</summary><form action={setup} className="mt-3 grid gap-3 sm:grid-cols-2"><fieldset disabled={busy} className="contents">{[["merchantLocationKey","Inventory location key"],["fulfillmentPolicyId","Fulfillment policy ID"],["paymentPolicyId","Payment policy ID"],["returnPolicyId","Return policy ID"]].map(([key,label])=><label key={key}>{label}<input name={key} defaultValue={view.metadata[key]||""} maxLength={150} className="mt-1 block h-9 w-full rounded-md border border-border bg-surface px-3"/></label>)}<button className={secondaryButton}>Verify and save setup</button></fieldset></form>{message?<p role="status" className="mt-2">{message}</p>:null}</details>:null}
  <p className="text-xs text-muted-foreground">Disconnect clears this app’s stored credentials; it does not delist anything. Revoke remaining app access in your provider account if needed.</p></div>;
}
