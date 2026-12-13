import "server-only";
import { createClient } from "@/lib/supabase/server";
import { uuidPattern, PHOTO_BUCKET } from "@/lib/listing/submission";
import { ownedPhotoPath } from "@/lib/connectors/security";
import { exportItem, exportPhotoName, type ExportSetup } from "./exports";
import { zipArchive } from "@/lib/photos/archive";

export class ExportAccessError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export function selectedExportIds(value: unknown): string[] {
  const ids = typeof value === "string" ? [value] : value;
  if (!Array.isArray(ids) || !ids.length || ids.length > 24 || ids.some(id => typeof id !== "string" || !uuidPattern.test(id)) || new Set(ids).size !== ids.length) throw new ExportAccessError("Select between 1 and 24 distinct inventory items.", 400);
  return ids as string[];
}

export async function ownedExportRecords(value: unknown) {
  const db = await createClient(), identity = await db.auth.getClaims(), owner = identity.data?.claims.sub;
  if (identity.error || !owner) throw new ExportAccessError("Sign in to prepare your inventory.", 401);
  const ids = selectedExportIds(value);
  const { data, error } = await db.from("inventory_items").select("*, item_photos(*), marketplace_listings(*)").eq("user_id", owner).in("id", ids).limit(24);
  if (error) throw new ExportAccessError("Inventory could not be loaded. Retry preparation.", 503);
  // All-or-nothing ownership check. Never silently export a partial selection.
  if (!data || data.length !== ids.length || data.some(item => item.user_id !== owner || !ids.includes(item.id))) throw new ExportAccessError("One or more selected items are unavailable.", 404);
  const records = ids.map(id => data.find(item => item.id === id)!);
  return { db, owner, records };
}

export async function ownedExportPhotos(owned: Awaited<ReturnType<typeof ownedExportRecords>>, setup: ExportSetup) {
  const files: { name: string; bytes: Uint8Array }[] = [];
  let total = 0;
  // Check EVERY path before the first Storage read, including other batch items.
  for (const item of owned.records) {
    if (item.item_photos.length > 12 || item.item_photos.some(photo => !ownedPhotoPath(photo.storage_path, owned.owner, item.id))) throw new ExportAccessError("An ordered photo is unavailable. Review the item's photos.", 400);
    if (setup.mode === "photos-zip" && !item.item_photos.length) throw new ExportAccessError("Each Poshmark photo-import item needs a photo.", 400);
    for (const [i, photo] of [...item.item_photos].sort((a, b) => a.sort_order - b.sort_order).entries()) {
      try { exportPhotoName(exportItem(item), i, photo.storage_path, setup.provider === "poshmark" && setup.mode === "photos-zip"); }
      catch (error) { throw new ExportAccessError(error instanceof Error ? error.message : "Unsupported photo name.", 400); }
    }
  }
  for (const item of owned.records) for (const [index, photo] of [...item.item_photos].sort((a, b) => a.sort_order - b.sort_order).entries()) {
    const result = await owned.db.storage.from(PHOTO_BUCKET).download(photo.storage_path);
    if (result.error || !result.data) throw new ExportAccessError("A private photo could not be downloaded. No partial archive was created.", 503);
    total += result.data.size;
    if (result.data.size > 10 * 1024 * 1024 || total > 50 * 1024 * 1024) throw new ExportAccessError("The photo set exceeds the 50 MB archive limit. Export fewer items or use individual photo downloads.", 413);
    files.push({ name: exportPhotoName(exportItem(item), index, photo.storage_path, setup.provider === "poshmark" && setup.mode === "photos-zip"), bytes: new Uint8Array(await result.data.arrayBuffer()) });
  }
  if (!files.length) throw new ExportAccessError("No photos to download.", 400);
  return zipArchive(files);
}
