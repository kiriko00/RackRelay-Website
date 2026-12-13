import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { AssistedExport } from "@/components/marketplaces/assisted-export";
import { requireIdentity } from "@/lib/auth/server";
import { ownedExportRecords, ExportAccessError } from "@/lib/assisted/server";
import { exportItem } from "@/lib/assisted/exports";
import { isImportMarketplace } from "@/lib/assisted/capabilities";

export default async function InventoryExportPage({ searchParams }: { searchParams: Promise<{ items?: string | string[]; marketplace?: string }> }) {
  await requireIdentity();
  const search = await searchParams;
  let items;
  try { items = (await ownedExportRecords(search.items)).records.map(exportItem); }
  catch (error) {
    return <div className="space-y-5"><PageHeader title="Prepare listing imports" description="Select inventory you own to prepare an official marketplace template." /><p role="alert" className="text-sm text-red-700">{error instanceof ExportAccessError ? error.message : "Inventory could not be loaded."}</p><Link href="/inventory" className="text-sm text-brand underline">Return to Inventory</Link></div>;
  }
  return <div className="mx-auto max-w-[1200px] space-y-6"><PageHeader title="Prepare listing imports" description={`${items.length} selected ${items.length === 1 ? "item" : "items"} · Local file preparation, no marketplace requests.`} /><AssistedExport items={items} initialProvider={isImportMarketplace(search.marketplace) ? search.marketplace : "ebay"} /></div>;
}
