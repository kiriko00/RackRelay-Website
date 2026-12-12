import { InventoryPageContent } from "@/components/inventory/inventory-page";

export default async function InventoryDraftsPage({ searchParams }: { searchParams: Promise<Record<string,string|undefined>> }) {
  const search=await searchParams;return <InventoryPageContent status="draft" pageValue={search.page} search={search}/>;
}
