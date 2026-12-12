import { InventoryPageContent } from "@/components/inventory/inventory-page";

export default async function SoldInventoryPage({ searchParams }: { searchParams: Promise<Record<string,string|undefined>> }) {
  const search=await searchParams;return <InventoryPageContent status="sold" pageValue={search.page} search={search}/>;
}
