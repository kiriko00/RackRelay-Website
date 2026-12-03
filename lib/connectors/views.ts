import type { Marketplace } from "../supabase/database.types";
export interface ConnectionView {
  provider:Marketplace;id?:string;environment?:string;state:string;type:string;
  capabilities:string[];missing:string[];metadata:Record<string,string>;canConnect?:boolean;connected?:boolean;
}
