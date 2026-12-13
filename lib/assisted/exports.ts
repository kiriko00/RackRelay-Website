import type { InventoryItem, MarketplaceListing } from "../supabase/database.types";
import type { InventoryRecord } from "../inventory/types";
import { isImportMarketplace, type ImportMarketplace } from "./capabilities";
import { parseCsv, spreadsheetSafe, writeCsv } from "./csv";

export type ExportItem = Pick<InventoryItem, "id" | "title" | "description" | "brand" | "size" | "color" | "material" | "sku" | "quantity" | "default_price" | "original_retail_price" | "status" | "sold_at" | "deletion_pending" | "selected_marketplaces"> & {
  photoCount: number;
  photoFormats: string[];
  listings: Pick<MarketplaceListing, "marketplace" | "title_override" | "description_override" | "price_override" | "status" | "connection_id" | "external_listing_id" | "external_state" | "manual_published_at" | "manual_removed_at" | "delisting_status">[];
};
export function exportItem(item: InventoryRecord): ExportItem {
  // Explicit allowlist: no purchase cost, notes, provider references, signed URLs,
  // Storage paths, account IDs or credential metadata reach the export form.
  const { id, title, description, brand, size, color, material, sku, quantity, default_price, original_retail_price, status, sold_at, deletion_pending, selected_marketplaces } = item;
  return { id, title, description, brand, size, color, material, sku, quantity, default_price, original_retail_price, status, sold_at, deletion_pending, selected_marketplaces, photoCount: item.item_photos.length, photoFormats: item.item_photos.map(photo => photo.storage_path.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase() ?? "unsupported"),
    listings: item.marketplace_listings.map(({ marketplace, title_override, description_override, price_override, status, connection_id, external_listing_id, external_state, manual_published_at, manual_removed_at, delisting_status }) => ({ marketplace, title_override, description_override, price_override, status, connection_id, external_listing_id, external_state, manual_published_at, manual_removed_at, delisting_status })) };
}

export const exportFields = ["blank", "title", "description", "price", "sku", "brand", "size", "color", "material", "quantity", "originalPrice", "draft", "category", "custom", "primaryPhoto", "altPhoto"] as const;
export type ExportField = typeof exportFields[number];
export interface ColumnMapping { field: ExportField; required: boolean }
export interface ExportSetup {
  provider: ImportMarketplace; template: string; headerRow: number; mappings: ColumnMapping[];
  values: Record<string, Record<string, string>>;
  eligible: boolean; reviewed: boolean; mode: "draft" | "photos-zip"; liveAcknowledged: boolean;
}
export interface ExportIssue { itemId?: string; message: string }
export interface ExportPlan { csv: string; issues: ExportIssue[]; warnings: string[]; rows: string[][] }

export function parseSetup(value: unknown): ExportSetup {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid export settings.");
  const v = value as Record<string, unknown>;
  if (!isImportMarketplace(v.provider) || typeof v.template !== "string" || !Number.isInteger(v.headerRow) || Number(v.headerRow) < 0 || Number(v.headerRow) > 9 || !Array.isArray(v.mappings) || v.mappings.length > 150 || !v.values || typeof v.values !== "object" || Array.isArray(v.values)) throw new Error("Choose an official CSV template and map its columns.");
  const mappings = v.mappings.map(m => {
    if (!m || typeof m !== "object" || !exportFields.includes(m.field) || typeof m.required !== "boolean") throw new Error("Invalid column mapping.");
    return { field: m.field as ExportField, required: m.required };
  });
  const values: ExportSetup["values"] = {};
  if (Object.keys(v.values).length > 24) throw new Error("Choose at most 24 items.");
  for (const [id, row] of Object.entries(v.values)) {
    if (!/^[a-f\d-]{36}$/i.test(id) || !row || typeof row !== "object" || Array.isArray(row) || Object.keys(row).length > 150) throw new Error("Invalid item mapping.");
    values[id] = {};
    for (const [index, text] of Object.entries(row)) {
      if (!/^\d{1,3}$/.test(index) || typeof text !== "string" || text.length > 5000) throw new Error("Invalid marketplace field.");
      values[id][index] = text;
    }
  }
  if (v.mode !== "draft" && v.mode !== "photos-zip") throw new Error("Choose a supported export mode.");
  return { provider: v.provider, template: v.template, headerRow: Number(v.headerRow), mappings, values, eligible: v.eligible === true, reviewed: v.reviewed === true, mode: v.mode, liveAcknowledged: v.liveAcknowledged === true };
}

export function headerKey(header: string): string { return header.trim().replace(/^\*/, "").split("(")[0].trim().toLowerCase(); }
// Suggestions use only published eBay/Poshmark field names. Depop's account
// template has no public column contract; the seller explicitly maps each field.
export function suggestMappings(provider: ImportMarketplace, headers: string[]): ColumnMapping[] {
  const ebay: Record<string, ExportField> = { action: "draft", "custom label": "sku", "category id": "category", title: "title", description: "description", quantity: "quantity", "start price": "price" };
  const posh: Record<string, ExportField> = { sku: "sku", title: "title", description: "description", brand: "brand", size: "size", quantity: "quantity", "listing price": "price", "original price": "originalPrice", availability: "draft", category: "category", department: "custom", condition: "custom", "sub-category": "custom", "primary image": "primaryPhoto" };
  return headers.map(h => ({ field: (provider === "ebay" ? ebay : provider === "poshmark" ? posh : {})[headerKey(h)] ?? (provider === "poshmark" && /^alt image \d+$/.test(headerKey(h)) ? "altPhoto" : "blank"), required: provider === "ebay" && ["action", "category id"].includes(headerKey(h)) || provider === "poshmark" && poshRequired.includes(headerKey(h)) }));
}
const poshRequired = ["sku", "title", "description", "department", "category", "quantity", "size", "original price", "listing price", "availability"];

export function exportSku(item: ExportItem): string { return item.sku?.trim() || `CL-${item.id}`; }
export function exportPhotoName(item: ExportItem, index: number, path: string, poshmark: boolean): string {
  const extension = path.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase();
  if (!extension || poshmark && extension === "webp") throw new Error("Poshmark photo ZIPs require JPEG or PNG originals. Download other formats individually and convert them locally.");
  const sku = exportSku(item);
  if (!/^[A-Za-z0-9-]{1,100}$/.test(sku)) throw new Error("Photo export needs a SKU of at most 100 letters, numbers or dashes.");
  return `${sku}-${index === 0 ? "CS" : String(index)}.${extension}`;
}

export function prepareExport(items: ExportItem[], setup: ExportSetup): ExportPlan {
  const issues: ExportIssue[] = [], warnings = ["Local validation only. Review the marketplace's import results; downloading does not publish or change inventory status.", "Photos remain private. Add the ordered photos in the marketplace; no private photo URL is exported."];
  const rows = parseCsv(setup.template), headers = rows[setup.headerRow];
  if (!headers || !headers.some(h => h.trim()) || headers.some(h => !h.trim()) || setup.mappings.length !== headers.length) throw new Error("Choose the actual column-header row and map every column. Remove empty trailing columns in your official CSV first.");
  if (rows.slice(0, setup.headerRow + 1).some(row => row.some(cell => spreadsheetSafe(cell) !== cell))) throw new Error("Template headers contain formula-like cells. Use the official plain CSV headers.");
  if (!setup.eligible) issues.push({ message: "Confirm that your seller account has access to this marketplace's import tool." });
  if (!setup.reviewed) issues.push({ message: "Check the official template instructions, mark every required column and verify category/attribute values." });
  if (!items.length || items.length > 24) issues.push({ message: "Select between 1 and 24 inventory items." });
  if (new Set(items.map(i => i.id)).size !== items.length) issues.push({ message: "Duplicate inventory selection." });
  const keys = headers.map(headerKey);
  if (setup.provider === "ebay") {
    if (headers.some(h => /Currency\s*=\s*(?!USD\b)[A-Z]{3}/i.test(h))) issues.push({ message: "Only USD draft templates are supported. Use the matching eBay site/template; no currency conversion is performed." });
    if (!keys.some((key, i) => key === "action" && setup.mappings[i].field === "draft")) issues.push({ message: "The eBay draft template must contain action, mapped to draft." });
    // A supplied account template may label its category column differently;
    // require explicit mapping instead of inventing another header alias.
    if (!setup.mappings.some(mapping => mapping.field === "category")) issues.push({ message: "Map the eBay category ID column to a verified marketplace category." });
  }
  if (setup.provider === "depop") for (const field of ["description", "price"]) if (!setup.mappings.some(mapping => mapping.field === field)) issues.push({ message: `Map the Depop ${field} column from your official template before export.` });
  if (setup.provider === "poshmark") {
    if (setup.headerRow !== 1) issues.push({ message: "Poshmark requires its two original header rows. Select row 2 as the column-header row." });
    for (const [key, field] of [["sku", "sku"], ["availability", "draft"], ["title", "title"], ["description", "description"], ["listing price", "price"], ["quantity", "quantity"]]) if (!keys.some((k, i) => k === key && setup.mappings[i].field === field)) issues.push({ message: `Map Poshmark ${key} to ${field}.` });
    for (const key of poshRequired) if (!keys.includes(key)) issues.push({ message: `The official Poshmark creation template needs its ${key} column.` });
    if (setup.mode === "photos-zip" && !keys.some((k, i) => k === "primary image" && setup.mappings[i].field === "primaryPhoto")) issues.push({ message: "Map the Primary Image column to the covershot filename for photo ZIP import." });
    if (setup.mode === "photos-zip" && !setup.liveAcknowledged) issues.push({ message: "Photos on Your Computer can publish immediately. Explicitly acknowledge publication or use Online Cloud + Draft instead." });
    warnings.push("Poshmark matches existing listings by SKU. Check your closet for matching SKUs before uploading; Crosslisting cannot detect external duplicates.");
  } else if (setup.mode !== "draft") issues.push({ message: "This provider uses draft CSV plus manually added photos, not a Poshmark photo-import ZIP." });
  const skus = new Set<string>();
  const data = items.map(item => {
    const issue = (message: string) => issues.push({ itemId: item.id, message });
    const listing = item.listings.find(l => l.marketplace === setup.provider);
    if (!listing || !item.selected_marketplaces.includes(setup.provider)) issue("Select this marketplace on the item before exporting.");
    if (item.sold_at || item.status === "sold" || item.status === "archived" || item.deletion_pending) issue("Sold, archived or deletion-pending items cannot be exported for new listings.");
    if (listing && (listing.connection_id || listing.external_listing_id || ["publishing", "live", "sold"].includes(listing.status) || listing.external_state === "pending" || listing.manual_published_at && !listing.manual_removed_at || ["required", "pending", "error"].includes(listing.delisting_status))) issue("An existing, API-managed or unresolved listing must be reconciled before preparing a new import.");
    const sku = exportSku(item);
    if (skus.has(sku.toLowerCase())) issue("Each exported item needs a unique SKU."); skus.add(sku.toLowerCase());
    if (setup.provider === "poshmark" && !/^[A-Za-z0-9-]{1,100}$/.test(sku)) issue("Use a unique SKU with up to 100 letters, numbers or dashes.");
    const title = listing?.title_override ?? item.title, description = listing?.description_override ?? item.description ?? "", price = listing?.price_override ?? item.default_price;
    if (setup.provider !== "depop" && title.length > 80) issue("Marketplace title exceeds 80 characters. Edit its override first.");
    if (setup.provider === "poshmark" && description.length > 1500) issue("Poshmark description exceeds 1,500 characters.");
    if (price === null || !Number.isFinite(price) || price <= 0) issue("Set a positive marketplace price before exporting.");
    if (setup.provider === "poshmark" && (price !== null && !Number.isInteger(price) || item.original_retail_price !== null && !Number.isInteger(item.original_retail_price))) issue("Poshmark prices must be whole USD amounts; values are never silently rounded.");
    if (setup.provider === "poshmark" && setup.mode === "photos-zip" && !item.photoCount) issue("Photo ZIP imports require an ordered covershot for each item.");
    if (setup.provider === "poshmark" && setup.mode === "photos-zip" && item.photoFormats.some(format => !["jpg", "jpeg", "png"].includes(format))) issue("Poshmark photo imports accept JPEG/PNG only. Convert unsupported originals locally or use draft mode and add photos later.");
    return headers.map((header, index) => {
      const mapping = setup.mappings[index], custom = setup.values[item.id]?.[String(index)]?.trim() ?? "";
      let value = "";
      switch (mapping.field) {
        case "title": value = title; break;
        case "description": value = description; break;
        case "price": value = price === null ? "" : price.toFixed(2); break;
        case "sku": value = sku; break;
        case "brand": case "size": case "color": case "material": value = item[mapping.field] ?? ""; break;
        case "quantity": value = String(item.quantity); break;
        case "originalPrice": value = item.original_retail_price === null ? "" : item.original_retail_price.toFixed(2); break;
        case "draft": value = setup.provider === "poshmark" && setup.mode === "photos-zip" ? "For Sale" : "Draft"; break;
        case "category": case "custom": value = custom; break;
        case "primaryPhoto": if (setup.provider === "poshmark" && setup.mode === "photos-zip") value = `${sku}-CS`; break;
        case "altPhoto": {
          const position = headerKey(header).match(/^alt image (\d+)$/)?.[1];
          if (!position) issue(`Use an officially named Alt Image position for ${header}.`);
          else if (setup.provider === "poshmark" && setup.mode === "photos-zip" && Number(position) < item.photoCount) value = `${sku}-${position}`;
          break;
        }
      }
      if ((mapping.required || mapping.field === "category" || setup.provider === "poshmark" && poshRequired.includes(headerKey(header))) && !value) issue(`Complete required column: ${header}.`);
      if (setup.provider === "poshmark" && /^(?:primary image|alt image \d+)$/.test(headerKey(header)) && value && (setup.mode === "draft" || !["primaryPhoto", "altPhoto"].includes(mapping.field))) issue("Use generated local photo filenames in ZIP mode. Leave image columns blank for drafts; private image URLs are never exported.");
      if (setup.provider === "ebay" && mapping.field === "category" && !/^\d{1,10}$/.test(value)) issue("Supply the numeric category ID from eBay's current taxonomy; master categories are not eBay IDs.");
      if (setup.provider === "poshmark" && ["listing price", "original price"].includes(headerKey(header)) && !/^\d+(?:\.00)?$/.test(value)) issue(`${header} must be a whole USD amount.`);
      if (/\/storage\/v1\/|[?&](?:token|access_token)=/i.test(value)) issue(`Private or credential-bearing URL rejected in ${header}.`);
      return value;
    });
  });
  const unmapped = headers.filter((_h, i) => setup.mappings[i].field === "blank");
  if (unmapped.length) warnings.push(`Left blank for marketplace review: ${unmapped.join(", ")}.`);
  for (const field of ["title", "description", "price"] as const) if (!setup.mappings.some(m => m.field === field)) warnings.push(`This template does not transfer ${field}. Copy it from the prepared listing on the item page.`);
  if (data.some(row => row.some(value => spreadsheetSafe(value) !== value))) warnings.push("Formula-like cell values have a safety apostrophe prefix. It may appear literally in the imported draft; review the field before publishing.");
  // Preserve original preamble/header cells. Discard all example/existing rows.
  const output = [...rows.slice(0, setup.headerRow + 1), ...data];
  const encoder = new TextEncoder();
  const estimatedBytes = output.reduce((total, row) => total + row.reduce((length, value) => length + encoder.encode(value).length + (value.match(/"/g)?.length ?? 0) + 4, 2), 0);
  if (estimatedBytes > 8 * 1024 * 1024) issues.push({ message: "The CSV exceeds the 8 MB export limit. Reduce the selection or duplicated long-text mappings." });
  return { csv: issues.length ? "" : writeCsv(output), issues, warnings, rows: data };
}
