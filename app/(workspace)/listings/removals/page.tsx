import { ListingsPageContent } from "@/components/inventory/listings-page";
export default async function RemovalTasksPage({searchParams}:{searchParams:Promise<{page?:string}>}){return <ListingsPageContent view="removals" pageValue={(await searchParams).page}/>;}
