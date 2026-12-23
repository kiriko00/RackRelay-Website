// Hand-maintained against the version-controlled migrations; regenerate when
// the schema changes. No credentials or remote schema introspection required.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type ItemStatus = "draft" | "active" | "sold" | "archived";
export type Marketplace = "ebay" | "depop" | "vinted" | "etsy" | "poshmark" | "grailed" | "facebook_marketplace";
export type ListingStatus = "draft" | "ready" | "publishing" | "live" | "error" | "sold" | "delisted";

export type InventoryItem = {
  id: string; user_id: string; status: ItemStatus; title: string;
  description: string | null; category: string | null; subcategory: string | null;
  brand: string | null; department: string | null; size: string | null;
  color: string | null; material: string | null; condition: string | null;
  condition_notes: string | null; sku: string | null; measurements: string | null;
  pattern: string | null; style: string | null; era: string | null;
  country_of_manufacture: string | null; default_price: number | null;
  original_retail_price: number | null; purchase_cost: number | null;
  quantity: number; item_weight: number | null; shipping_notes: string | null;
  created_at: string; updated_at: string; sold_at: string | null;
  revision: number; last_mutation_id: string | null; deletion_pending: boolean;
  selected_marketplaces: Marketplace[];
};
export type MarketplaceListing = {
  id: string; item_id: string; marketplace: Marketplace; status: ListingStatus;
  external_listing_id: string | null; title_override: string | null;
  description_override: string | null; price_override: number | null;
  missing_fields: string[]; marketplace_specifics: Json; error_message: string | null;
  created_at: string; updated_at: string; published_at: string | null; sold_at: string | null;
  delisting_status: "none" | "required" | "pending" | "succeeded" | "error";
  delisting_error: string | null;
  connection_id: string | null; external_listing_url: string | null;
  provider_references: Json; last_synced_at: string | null; sync_error: string | null;
  external_state: string | null;
  manual_listing_url: string | null; manual_published_at: string | null; manual_removed_at: string | null;
};
export type ItemPhoto = { id: string; item_id: string; storage_path: string; sort_order: number; created_at: string };
export type Sale = {
  id: string; item_id: string; marketplace_listing_id: string | null;
  sale_channel: string; sale_price: number; marketplace_fees: number | null;
  shipping_cost: number | null; sold_at: string; created_at: string;
  currency: string; source_connection_id: string | null; source_event_id: string | null;
};
export type MarketplaceConnection = {
  id:string; user_id:string; marketplace:Exclude<Marketplace,"poshmark"|"grailed">; environment:string;
  connection_status:"connected"|"setup_required"|"disconnected"|"reauth_required"|"error";
  provider_account_id:string|null; encrypted_access_token:string|null; encrypted_refresh_token:string|null;
  encrypted_webhook_secret:string|null; token_expires_at:string|null; scopes:string[]; metadata:Json;
  refresh_lock:string|null; refresh_locked_at:string|null; connected_at:string|null; updated_at:string;
};
export type MarketplaceRun = { id:string;user_id:string;connection_id:string|null;listing_id:string|null;action:"publish"|"update"|"delist"|"status"|"sync"|"webhook";status:"running"|"succeeded"|"pending"|"error"|"uncertain";error_code:string|null;message:string|null;created_at:string;finished_at:string|null };
export type MarketplaceEvent = { id:string;user_id:string;connection_id:string;event_key:string;status:"received"|"processed"|"unmatched"|"conflict"|"error";listing_id:string|null;message:string|null;created_at:string;updated_at:string };
type Relation<Name extends string> = [{
  foreignKeyName: Name; columns: ["item_id"]; isOneToOne: false;
  referencedRelation: "inventory_items"; referencedColumns: ["id"];
}];
type Table<Row, Required extends keyof Row, Relationships = []> = {
  Row: Row; Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>; Relationships: Relationships;
};
export type Database = {
  public: {
    Tables: {
      privacy_requests: Table<{id:string;user_id:string;kind:"export"|"delete"|"question";details:string;created_at:string;status:"submitted"|"reviewing"|"closed";response:string|null}, "kind">;
      inventory_items: Table<InventoryItem, "user_id" | "title">;
      marketplace_listings: Table<MarketplaceListing, "item_id" | "marketplace", Relation<"marketplace_listings_item_id_fkey">>;
      item_photos: Table<ItemPhoto, "item_id" | "storage_path" | "sort_order", Relation<"item_photos_item_id_fkey">>;
      sales: Table<Sale, "item_id" | "sale_channel" | "sale_price", Relation<"sales_item_id_fkey">>;
      photo_cleanup_jobs: Table<{ id: string; user_id: string; item_id: string; storage_path: string; created_at: string }, "user_id" | "item_id" | "storage_path">;
      marketplace_connections:Table<MarketplaceConnection,"user_id"|"marketplace"|"environment">;
      marketplace_sync_runs:Table<MarketplaceRun,"user_id"|"action"|"status">;
      marketplace_events:Table<MarketplaceEvent,"user_id"|"connection_id"|"event_key"|"status">;
      marketplace_oauth_states:Table<{state_hash:string;user_id:string;marketplace:string;environment:string;browser_hash:string;encrypted_verifier:string;expires_at:string;created_at:string},"state_hash"|"user_id"|"marketplace"|"environment"|"browser_hash"|"encrypted_verifier"|"expires_at">;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_inventory_item: {
        Args: { p_id: string; p_master: Json; p_listings: Json; p_photos: Json };
        Returns: Json;
      };
      update_inventory_item: { Args: { p_id: string; p_revision: number; p_mutation: string; p_master: Json; p_listings: Json; p_photos: Json }; Returns: Json };
      record_inventory_sale: { Args: { p_id: string; p_sale_id: string; p_revision: number; p_sale: Json }; Returns: Json };
      inventory_lifecycle: { Args: { p_id: string; p_revision: number; p_action: string }; Returns: Json };
      claim_marketplace_operation:{Args:{p_owner:string;p_listing:string;p_run:string;p_connection:string;p_action:string};Returns:Json};
      record_marketplace_sale:{Args:{p_connection:string;p_event:string;p_listing:string;p_amount:number;p_currency:string;p_sold_at:string};Returns:Json};
      finish_marketplace_operation:{Args:{p_owner:string;p_run:string;p_result:Json};Returns:Json};
      record_manual_listing:{Args:{p_listing:string;p_url:string};Returns:Json};
      confirm_manual_removal:{Args:{p_listing:string};Returns:Json};
      record_pending_marketplace_sale:{Args:{p_connection:string;p_listing:string};Returns:Json};
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
