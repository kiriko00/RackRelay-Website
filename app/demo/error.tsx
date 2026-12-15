"use client";
import { brand } from "@/lib/brand";
import Link from "next/link";
import { primaryButton,secondaryButton } from "@/components/listing/form-fields";
import { resetDemoWorkspace } from "@/lib/demo/store";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function DemoError({reset}:{reset:()=>void}) {
  const router=useRouter(),[message,setMessage]=useState("");
  return <main className="mx-auto max-w-xl space-y-5 px-5 py-16"><p className="text-sm font-medium text-brand">Interactive demo</p><h1 className="text-2xl font-semibold">The demo could not be displayed</h1><p className="text-sm leading-7 text-muted-foreground">Try again, or reset the sample workspace in this browser. Your real account data is unaffected.</p>{message?<p role="alert" className="text-sm text-red-700">{message}</p>:null}<div className="flex flex-wrap gap-3"><button className={primaryButton} onClick={reset}>Try again</button><button className={secondaryButton} onClick={()=>{if(window.confirm("Reset this browser-local demo?")){try{resetDemoWorkspace();reset();router.replace("/demo");router.refresh();}catch{setMessage("Browser storage is unavailable. Enable storage for this local site, then retry.");}}}}>Reset Demo</button><Link href="/" className={secondaryButton}>{brand.name} home</Link></div></main>;
}
