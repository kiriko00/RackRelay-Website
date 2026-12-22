import type { InventoryStatus, ListingStatus } from "@/lib/types";
type Status = InventoryStatus | ListingStatus;
const tones: Record<Status,string> = {Active:"positive",Archived:"neutral",Draft:"neutral",Ready:"info",Publishing:"info",Live:"positive",Error:"danger",Sold:"sold",Delisted:"neutral"};
export function StatusBadge({status}:{status:Status}) {return <span className={`status status-${tones[status]}`}>{status}</span>;}
