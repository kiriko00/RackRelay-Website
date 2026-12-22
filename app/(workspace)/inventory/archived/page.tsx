import { InventoryPageContent } from "@/components/inventory/inventory-page";
export default async function ArchivedPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const search=await searchParams;return <InventoryPageContent status="archived" pageValue={search.page} search={search}/>;
}
