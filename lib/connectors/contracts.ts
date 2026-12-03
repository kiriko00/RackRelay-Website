import type { InventoryItem, Marketplace, MarketplaceListing } from "../supabase/database.types";

export type Provider = Exclude<Marketplace, "poshmark" | "grailed">;
export type ValidationState = "Ready" | "Missing required fields" | "Invalid values" | "Account setup required" | "Authentication required" | "Provider access unavailable";
export interface ProviderValidation { state: ValidationState; issues: string[] }
export interface EffectiveProduct {
  item: Pick<InventoryItem,"id"|"user_id"|"status"|"sold_at"|"deletion_pending"|"quantity"|"brand"|"condition"|"condition_notes">;
  listing: Pick<MarketplaceListing,"id"|"item_id"|"marketplace"|"status"|"external_listing_id"|"external_listing_url"|"provider_references"|"connection_id"|"published_at">;
  title: string;
  description: string;
  price: number;
  currency: string;
  photos: { url: string; blob?: Blob }[];
  config: Record<string, string>;
}
export interface ProviderConnection {
  id: string; ownerId: string; provider: Provider; environment: string;
  accessToken: string; refreshToken?: string; signingKey?: string;
  metadata: Record<string, string>;
}
export interface ExternalListing {
  externalId: string;
  url?: string;
  state: "live" | "draft" | "publishing" | "delisted" | "sold" | "error";
  refs: Record<string, string>;
}
export interface NormalizedSale {
  eventId: string; externalId: string; sku?: string;
  amount: number; currency: string; soldAt: string; quantity: number;
}
export interface ProviderResult<T> {
  ok: boolean;
  value?: T;
  error?: { code: string; message: string; retryable: boolean; uncertain: boolean };
}
export interface ProviderAdapter {
  provider: Provider;
  capabilities: readonly ("authentication" | "create" | "update" | "delist" | "status" | "sales" | "webhooks" | "ontology")[];
  validate: (product: EffectiveProduct, connection: ProviderConnection) => ProviderValidation;
  setup?: (connection: ProviderConnection) => Promise<Record<string, string>>;
  publish: (product: EffectiveProduct, connection: ProviderConnection, checkpoint: (refs: Record<string,string>) => Promise<void>) => Promise<ExternalListing>;
  update?: (product: EffectiveProduct, connection: ProviderConnection) => Promise<ExternalListing>;
  delist?: (product: EffectiveProduct, connection: ProviderConnection) => Promise<ExternalListing>;
  status?: (product: EffectiveProduct, connection: ProviderConnection) => Promise<ExternalListing>;
  sales?: (connection: ProviderConnection, cursor?: string) => Promise<{ sales: NormalizedSale[]; cursor?: string }>;
  orderSales?: (connection:ProviderConnection,orderId:string) => Promise<NormalizedSale[]>;
  ontology?: (connection: ProviderConnection) => Promise<unknown>;
  registerWebhook?: (connection: ProviderConnection, url: string) => Promise<{ id: string; secret: string }>;
}
export type HttpTransport = (url: string, init?: RequestInit) => Promise<Response>;
export class ProviderFailure extends Error {
  constructor(public code: string, message: string, public retryable = false, public uncertain = false) { super(message); }
}
export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function strings(value: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(record(value)).filter((entry): entry is [string,string] => typeof entry[1] === "string"));
}
export function entries(value: unknown): Record<string, unknown>[] { return Array.isArray(value) ? value.map(record) : []; }
export function id(value: unknown): string {
  if ((typeof value !== "string" && typeof value !== "number") || !String(value)) throw new ProviderFailure("response_invalid", "The provider did not return a required identifier. Reconcile before retrying.", false, true);
  return String(value);
}
export async function normalized<T>(run: () => Promise<T>): Promise<ProviderResult<T>> {
  try { return { ok: true, value: await run() }; }
  catch (error) {
    return { ok: false, error: error instanceof ProviderFailure ? { code:error.code, message:error.message, retryable:error.retryable, uncertain:error.uncertain } : { code:"operation_uncertain", message:"The provider operation could not be confirmed. Reconcile its status before retrying.", retryable:false, uncertain:true } };
  }
}
