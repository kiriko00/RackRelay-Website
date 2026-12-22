import Link from "next/link";
import { getSales, pageNumber } from "@/lib/inventory/records";
import { netProceeds } from "@/lib/inventory/sale";
import { date, money } from "@/lib/inventory/presentation";
import { PageHeader } from "@/components/page-header";
import { ItemPhoto } from "@/components/inventory/item-photo";
import { RecordPagination } from "@/components/inventory/record-pagination";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageNumber((await searchParams).page);
  const { sales, count } = await getSales(page);
  const removalCount=(item:typeof sales[number]["item"])=>item.marketplace_listings.filter(l=>["required","pending","error"].includes(l.delisting_status)).length;
  return <div className="mx-auto max-w-[1480px] space-y-6">
    <PageHeader title="Sales" description={`${count} recorded sales. Keep the sale and its remaining marketplace tasks together.`} />
    <p className="text-xs text-muted-foreground">Missing fees/shipping are treated as zero for the estimate, not verified zero costs. Dates are UTC. Provider amounts retain their currency; no exchange-rate conversion. Manual entries are user-confirmed.</p>
    <section className="overflow-x-auto rounded-lg border border-border bg-surface">
      {!sales.length ? <p className="p-6 text-sm text-muted-foreground">No sales recorded. Use Mark sold on an inventory item detail page.</p> : <><div className="divide-y divide-border md:hidden">{sales.map(sale=><article key={sale.id} className="space-y-4 p-4"><div className="flex gap-3"><ItemPhoto url={sale.item.photos[0]?.url} title={sale.item.title}/><div><Link href={`/inventory/${sale.item.id}`} className="text-sm font-semibold">{sale.item.title}</Link><p className="mt-2 text-sm">{money(sale.sale_price,sale.currency)} · {sale.sale_channel.replaceAll("_"," ")}</p><p className="mt-1 text-xs text-muted-foreground">{date(sale.sold_at)} · {sale.source_connection_id?"Provider synchronized":"User confirmed"}</p></div></div><Link href={`/inventory/${sale.item.id}`} className="inline-block text-sm text-brand underline">{removalCount(sale.item)?`${removalCount(sale.item)} removals need attention`:"Review sale & listing details"}</Link></article>)}</div><table className="hidden w-full min-w-[1000px] text-left text-sm md:table">
        <thead className="border-b border-border bg-surface-subtle text-xs text-muted-foreground"><tr>
          {["Item", "Channel", "Sale price", "Fees", "Shipping", "Approx. net", "Sold date","Next step"].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-border">{sales.map(sale => <tr key={sale.id}>
          <td className="px-4 py-4"><div className="flex items-center gap-3"><ItemPhoto url={sale.item.photos[0]?.url} title={sale.item.title} /><Link href={`/inventory/${sale.item.id}`} className="max-w-xs break-words font-medium text-brand hover:underline">{sale.item.title}</Link></div></td>
          <td className="px-4 py-3">{sale.sale_channel.replaceAll("_", " ")}<span className="block text-xs text-muted-foreground">{sale.source_connection_id?"Provider-synchronized":"User confirmed"}</span></td>
          <td className="px-4 py-3 tabular-nums">{money(sale.sale_price,sale.currency)}</td>
          <td className="px-4 py-3 tabular-nums">{sale.marketplace_fees === null ? "Not entered" : money(sale.marketplace_fees,sale.currency)}</td>
          <td className="px-4 py-3 tabular-nums">{sale.shipping_cost === null ? "Not entered" : money(sale.shipping_cost,sale.currency)}</td>
          <td className="px-4 py-3 tabular-nums">{money(netProceeds(sale.sale_price, sale.marketplace_fees, sale.shipping_cost),sale.currency)}</td>
          <td className="whitespace-nowrap px-4 py-3">{date(sale.sold_at)}</td>
          <td className="px-4 py-3"><Link className="text-xs font-medium text-brand underline" href={`/inventory/${sale.item.id}`}>{removalCount(sale.item)?`${removalCount(sale.item)} removals pending`:"Review details"}</Link></td>
        </tr>)}</tbody>
      </table></>}
    </section>
    <RecordPagination page={page} count={count} href="/sales" />
  </div>;
}
