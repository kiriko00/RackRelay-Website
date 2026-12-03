import Link from "next/link";
import { MarketplaceIdentity } from "@/components/marketplace-identity";
import { connectionViews } from "@/lib/connectors/server/views";
import { marketplaceKey } from "@/lib/inventory/presentation";

export async function MarketplaceSummary() {
  const views=await connectionViews();
  return <section className="rounded-lg border border-border bg-surface"><div className="border-b border-border px-4 py-3.5"><h2 className="text-sm font-semibold">Marketplace status</h2><p className="mt-0.5 text-xs text-muted-foreground">Current account access, not listing state</p></div><div className="divide-y divide-border px-4">{views.map(view => <div key={view.provider} className="flex items-center justify-between gap-3 py-3 text-xs"><MarketplaceIdentity id={marketplaceKey(view.provider)} /><span className="text-right text-muted-foreground">{view.state}<span className="block text-[10px]">{view.environment}</span></span></div>)}</div><div className="border-t border-border px-4 py-3"><Link href="/marketplaces" className="text-xs font-medium text-brand hover:underline">Manage marketplaces →</Link></div></section>;
}
