import { assistedCapabilities,connectorMetadata } from "@/lib/connectors/config";
import { connectionViews } from "@/lib/connectors/server/views";
import { marketplaceKey } from "@/lib/inventory/presentation";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { PageHeader } from "@/components/page-header";
import { ConnectionControls } from "@/components/marketplaces/connection-controls";
import { MarketplaceAction } from "@/components/marketplaces/marketplace-action";
import { requireIdentity } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { secondaryButton } from "@/components/listing/form-fields";

export default async function MarketplacesPage({searchParams}:{searchParams:Promise<{connection?:string}>}) {
  const views=await connectionViews(),owner=await requireIdentity(),db=await createClient();
  const feedback=(await searchParams).connection;
  const [runs,events]=await Promise.all([
    db.from("marketplace_sync_runs").select("id,action,status,message,created_at").eq("user_id",owner.id).order("created_at",{ascending:false}).limit(12),
    db.from("marketplace_events").select("id,status,message,created_at").eq("user_id",owner.id).in("status",["error","unmatched","conflict"]).order("created_at",{ascending:false}).limit(12),
  ]);
  return <div className="mx-auto max-w-[1200px] space-y-6">
    <PageHeader title="Marketplaces" description="Prepare manually for every destination. Add authorized automation when access and setup are ready." action={<Link href="/create-listing" className={secondaryButton}>Prepare a listing</Link>}/>
    {feedback?<p role="status" className="rounded-md border border-border bg-surface p-3 text-sm">{feedback==="connected"?"Authorization saved. Review seller setup before publishing.":feedback==="setup_required"?"Authorization saved; seller setup needs attention.":"Connection was not completed. Retry Connect from this signed-in browser."}</p>:null}
    <div className="flex flex-wrap gap-3"><MarketplaceAction label="Sync marketplaces" payload={{action:"sync"}}/><MarketplaceAction label="Retry pending delisting" payload={{action:"retryDelisting"}}/></div>
    <p className="text-xs leading-5 text-muted-foreground">Publishing and activation are real operations and may incur provider fees. eBay defaults to Sandbox. Etsy has no general Sandbox: use an authorized test shop and eligible items. Selection does not connect an account.</p>
    <div className="grid items-start gap-5 md:grid-cols-2">{views.map(view=>{
      const meta=connectorMetadata[view.provider];return <section key={view.provider} className="panel space-y-4 p-5">
        <div className="flex flex-wrap justify-between gap-3"><h2 className="text-sm font-semibold"><MarketplaceIdentity id={marketplaceKey(view.provider)}/></h2><p className="text-xs font-medium">{view.state}{view.environment?` · ${view.environment}`:""}</p></div>
        <p className="text-sm font-medium text-brand">{assistedCapabilities[view.provider].fileImport?"Official CSV import · seller setup required":"Copy fields & ordered photos"}</p><p className="text-sm leading-6 text-muted-foreground">{assistedCapabilities[view.provider].instructions}</p><p className="text-xs text-muted-foreground">Prefilled listing links: no documented support found.</p><p className="text-sm leading-6 text-muted-foreground">{meta.description}</p><p className="text-xs font-medium">Automation: {view.type}</p>
        <p className="text-xs text-muted-foreground">Connector capabilities: {view.capabilities.join(", ")||"Manual preparation only"}. Capability does not imply account approval.</p>
        {view.provider!=="poshmark"&&view.provider!=="grailed"?<ConnectionControls view={view}/>:<p className="text-xs text-muted-foreground">Copy prepared details and ordered photos from an item page. Confirm externally listed only after creating the listing yourself.</p>}
        {view.connected&&view.id&&view.provider!=="facebook_marketplace"?<p className="break-all text-xs text-muted-foreground">Webhook endpoint: /api/marketplaces/webhooks/{view.provider}/{view.id} — configure the official subscription and signature secret before use.</p>:null}
        {meta.documentation?<a href={meta.documentation} target="_blank" rel="noreferrer" className="inline-block text-xs font-medium text-brand underline">Official documentation</a>:null}
        <div className="border-t border-border pt-4"><Link href="/inventory" className="text-sm font-medium text-brand">Open inventory to prepare listings</Link></div>
      </section>;
    })}</div>
    <section className="rounded-lg border border-border bg-surface p-5"><h2 className="text-sm font-semibold">Recent operations</h2><ul className="mt-3 divide-y divide-border text-xs">{runs.data?.length?runs.data.map(run=><li key={run.id} className="py-3">{run.action} · {run.status}{run.message?` — ${run.message}`:""}</li>):<li>No recorded operations. Apply the migration before enabling connections.</li>}</ul></section>
    {events.data?.length?<section className="rounded-lg border border-amber-200 bg-amber-50 p-5"><h2 className="text-sm font-semibold">Sale/event attention</h2><ul className="mt-2 space-y-2 text-xs">{events.data.map(event=><li key={event.id}>{event.status}: {event.message}</li>)}</ul></section>:null}
    <p className="text-xs text-muted-foreground">The term &apos;Etsy&apos; is a trademark of Etsy, Inc. This application uses the Etsy API but is not endorsed or certified by Etsy, Inc.</p>
  </div>;
}
