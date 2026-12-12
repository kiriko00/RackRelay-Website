import { InventoryPageContent } from "@/components/inventory/inventory-page";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string,string|undefined>> }) {
  const search=await searchParams;return <InventoryPageContent pageValue={search.page} search={search}/>;
}
