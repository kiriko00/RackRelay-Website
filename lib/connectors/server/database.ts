import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ProviderFailure } from "../contracts";

// Privileged client is confined to marketplace credentials and verified
// provider orchestration. Never import it into inventory CRUD or browser code.
export function marketplaceDatabase() {
  const key=process.env.SUPABASE_SECRET_KEY;
  if(!key||!process.env.NEXT_PUBLIC_SUPABASE_URL)throw new ProviderFailure("configuration","Marketplace server storage is not configured.");
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
