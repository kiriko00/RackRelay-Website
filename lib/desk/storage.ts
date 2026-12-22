import {
  blankItem,
  channels,
  columns,
  currencies,
  validPrice,
  type Item,
  type Currency,
  type Offer,
} from "./item";
import { validManualUrl } from "../manual/marketplaces";

let database: Promise<IDBDatabase> | undefined;
function open() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("rackrelay-seller", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("items", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("Allow site storage to save your inventory here."));
  }));
}
export async function readItems(): Promise<Item[]> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction("items").objectStore("items").getAll();
    request.onsuccess = () =>
      resolve(
        (request.result as Item[]).sort((a, b) =>
          b.updated.localeCompare(a.updated),
        ),
      );
    request.onerror = () =>
      reject(new Error("Could not open this browser’s inventory."));
  });
}
// Compare and write inside the same transaction so another tab cannot clobber
// new declarations. New items and restores use add(), never an upsert.
export async function commit(
  changes: Item[],
  deleting = false,
): Promise<Item[]> {
  const db = await open();
  const next = changes.map((item) => ({
    ...item,
    id: item.id || crypto.randomUUID(),
    revision: item.revision + 1,
    updated: new Date().toISOString(),
  }));
  return new Promise((resolve, reject) => {
    const tx = db.transaction("items", "readwrite");
    const store = tx.objectStore("items");
    let conflict = false;
    tx.oncomplete = () => resolve(next);
    tx.onabort = () =>
      reject(
        new Error(
          conflict || tx.error?.name === "ConstraintError"
            ? "This item already exists or changed in another tab. Reload before trying again."
            : "Storage failed. Check available space and allow site data. Nothing was saved.",
        ),
      );
    next.forEach((item) => {
      if (item.revision === 1 && !deleting) {
        store.add(item);
        return;
      }
      const read = store.get(item.id);
      read.onsuccess = () => {
        if (read.result?.revision !== item.revision - 1) {
          conflict = true;
          tx.abort();
          return;
        }
        if (deleting) store.delete(item.id);
        else store.put(item);
      };
    });
  });
}
export async function preparePhoto(blob: Blob, limit = 2048, quality = 0.91) {
  if (
    !["image/jpeg", "image/webp", "image/png"].includes(blob.type) ||
    blob.size > 15 * 1024 * 1024
  )
    throw new Error("Choose JPEG, WebP or PNG photos up to 15 MB each.");
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(new Error("Could not process this photo.")),
      "image/jpeg",
      quality,
    ),
  );
}
function dataUrl(photo: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read a photo."));
    reader.readAsDataURL(photo);
  });
}
export async function backup(items: Item[]) {
  const output: BlobPart[] = ['{"format":"rackrelay-1","items":['];
  for (const item of items) {
    if (output.length > 1) output.push(",");
    output.push(
      new Blob([
        JSON.stringify({
          ...item,
          photos: await Promise.all(item.photos.map(dataUrl)),
        }),
      ]),
    );
  }
  output.push("]}");
  return new Blob(output, { type: "application/json" });
}
const dateOK = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
const currencyOK = (value: Currency) => currencies.includes(value);
const textOK = (v: unknown, max = 250) =>
  typeof v === "string" && v.length <= max;
const amountOK = (v: string) => v === "" || validPrice(v);
function validOffer(o: Offer) {
  return (
    o &&
    channels.includes(o.channel) &&
    textOK(o.title) &&
    textOK(o.description, 10000) &&
    textOK(o.price) &&
    amountOK(o.price) &&
    (o.currency === undefined || currencyOK(o.currency)) &&
    (o.published === undefined || dateOK(o.published)) &&
    (o.removed === undefined || (dateOK(o.removed) && o.published)) &&
    (o.link === undefined ||
      o.link === "" ||
      (textOK(o.link, 2000) && validManualUrl(o.channel, o.link)))
  );
}
export async function restore(file: File, existing: Item[]): Promise<Item[]> {
  if (file.size > 128 * 1024 * 1024)
    throw new Error("Restore one backup of up to 128 MB at a time.");
  const payload = JSON.parse(await file.text());
  const invalid = new Error("This file is not a valid Rackrelay backup.");
  if (
    payload?.format !== "rackrelay-1" ||
    !Array.isArray(payload.items) ||
    !payload.items.length
  )
    throw invalid;
  const ids = new Set(existing.map((i) => i.id));
  const items: Item[] = [];
  for (const i of payload.items as Item[]) {
    if (
      !i ||
      !textOK(i.id) ||
      !/^[a-f\d-]{36}$/i.test(i.id) ||
      !currencyOK(i.currency) ||
      !columns.every((k) => textOK(i[k], k === "description" ? 10000 : 250)) ||
      !i.title.trim() ||
      !amountOK(i.price) ||
      !amountOK(i.retail) ||
      typeof i.prepared !== "boolean" ||
      !Array.isArray(i.photos) ||
      i.photos.length > 12 ||
      !Array.isArray(i.offers) ||
      !i.offers.every(validOffer) ||
      new Set(i.offers.map((o) => o.channel)).size !== i.offers.length ||
      (i.sale !== undefined &&
        (!i.sale ||
          !textOK(i.sale.amount) ||
          !validPrice(i.sale.amount) ||
          !currencyOK(i.sale.currency) ||
          !dateOK(i.sale.date) ||
          (i.sale.channel !== "other" && !channels.includes(i.sale.channel))))
    )
      throw invalid;
    if (ids.has(i.id)) continue;
    const photos: Blob[] = [];
    for (const url of i.photos as unknown as string[]) {
      if (
        typeof url !== "string" ||
        !url.startsWith("data:image/jpeg;base64,") ||
        url.length > 22000000
      )
        throw invalid;
      const bytes = Uint8Array.from(atob(url.slice(23)), (c) =>
        c.charCodeAt(0),
      );
      if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
        throw invalid;
      const photo = new Blob([bytes], { type: "image/jpeg" });
      const bitmap = await createImageBitmap(photo);
      bitmap.close();
      photos.push(photo);
    }
    ids.add(i.id);
    const clean = blankItem();
    for (const key of columns) if (key !== "currency") clean[key] = i[key];
    items.push({
      ...clean,
      id: i.id,
      currency: i.currency,
      prepared: i.prepared,
      sale: i.sale,
      offers: i.offers,
      photos,
    });
  }
  return items;
}

export async function cloudPhotos(photos: Blob[]) {
  const budget = 3900000;
  let selected = photos;
  for (const width of [1440, 1024, 800]) {
    if (selected.reduce((sum, p) => sum + p.size, 0) <= budget) return selected;
    selected = [];
    for (const photo of photos)
      selected.push(await preparePhoto(photo, width, 0.8));
  }
  if (selected.reduce((sum, p) => sum + p.size, 0) > budget)
    throw new Error(
      "These photos are too large for one upload. Choose fewer photos.",
    );
  return selected;
}
