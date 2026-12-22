"use client";
import { useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { record } from "@/lib/connectors/contracts";
import { secondaryButton } from "@/components/listing/form-fields";

function summary(value:unknown):string {
  if(Array.isArray(value))return value.map(entry=>{
    const row=record(entry),input=record(row.input),result=record(row.result),data=record(result.value),error=record(result.error);
    const count=typeof data.count==="number"?`${data.count} order lines checked${data.more?"; more remain, sync again":""}`:"Completed";
    const outcome=result.ok===false?error.message:(data.state??count);
    return `${input.marketplace||input.provider||data.provider||"Destination"}: ${outcome}`;
  }).join("\n");
  const data=record(value);
  if(data.results)return `${summary(data.results)}${Array.isArray(data.delisting)&&data.delisting.length?`\nDelisting:\n${summary(data.delisting)}`:""}`;
  if(data.disconnected)return "Disconnected locally. Existing external listings have not been removed.";
  if(data.registered)return "Webhook registered; its signing secret is stored server-side.";
  if(data.missing&&Array.isArray(data.missing)&&data.missing.length)return `Setup required: ${data.missing.join(", ")}`;
  if(data.state)return String(data.state);
  return "Action completed. Current state is shown on this page.";
}

export function MarketplaceAction({label,payload,confirm=false}:{label:string;payload:Record<string,unknown>;confirm?:boolean}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");const lock=useRef(false),router=useRouter();
  async function run() {
    if(lock.current)return;
    if(confirm&&!window.confirm("This sends real requests to the configured marketplace environment and may create a public listing or incur marketplace fees. Continue?"))return;
    lock.current=true;setBusy(true);setMessage("");
    try {
      const response=await fetch("/api/marketplaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=record(await response.json());if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Marketplace action failed");
      const result=record(data.result);
      if(typeof result.authorizationUrl==="string"){window.location.assign(result.authorizationUrl);return;}
      // Display only normalized application results; responses never contain tokens.
      setMessage(payload.action==="ontology"?JSON.stringify(data.result,null,2):summary(data.result));router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Operation could not be confirmed");}
    finally{lock.current=false;setBusy(false);}
  }
  return <div className="min-w-0"><button type="button" disabled={busy} onClick={run} className={secondaryButton}>{busy?"Working…":label}</button>{message?<pre role="status" className="mt-2 max-h-72 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-surface-subtle p-3 text-xs leading-5">{message}</pre>:null}</div>;
}
