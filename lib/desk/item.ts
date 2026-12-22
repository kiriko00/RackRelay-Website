import type { Marketplace } from "../supabase/database.types";
import { validManualUrl } from "../manual/marketplaces";
import type { ExportItem } from "../assisted/exports";
import { parseCsv, writeCsv } from "../assisted/csv";

export type Channel = Marketplace;
export const channels: Channel[] = [
  "ebay",
  "depop",
  "vinted",
  "poshmark",
  "etsy",
  "grailed",
  "facebook_marketplace",
];
export const currencies = ["USD", "GBP", "EUR", "CAD", "AUD"] as const;
export type Currency = (typeof currencies)[number];
export type Offer = {
  channel: Channel;
  title: string;
  description: string;
  price: string;
  currency?: Currency;
  published?: string;
  link?: string;
  removed?: string;
};
export type Sale = {
  channel: Channel | "other";
  amount: string;
  currency: Currency;
  date: string;
};
export type Item = {
  id: string;
  revision: number;
  updated: string;
  title: string;
  description: string;
  price: string;
  currency: Currency;
  category: string;
  brand: string;
  size: string;
  color: string;
  condition: string;
  sku: string;
  material: string;
  location: string;
  retail: string;
  photos: Blob[];
  offers: Offer[];
  prepared: boolean;
  sale?: Sale;
};
export function blankItem(): Item {
  return {
    id: "",
    revision: 0,
    updated: "",
    title: "",
    description: "",
    price: "",
    currency: "USD",
    category: "",
    brand: "",
    size: "",
    color: "",
    condition: "",
    material: "",
    sku: "",
    location: "",
    retail: "",
    photos: [],
    offers: [],
    prepared: false,
  };
}
export function newOffer(channel: Channel): Offer {
  return { channel, title: "", description: "", price: "" };
}
export function effective(item: Item, offer: Offer) {
  return {
    title: offer.title.trim() || item.title.trim(),
    description: offer.description.trim() || item.description.trim(),
    currency: offer.currency ?? item.currency,
    price:
      offer.price ||
      (offer.currency && offer.currency !== item.currency ? "" : item.price),
  };
}
export const validPrice = (value: string) =>
  /^\d{1,9}(?:\.\d{1,2})?$/.test(value) && Number(value) > 0;
export const live = (o: Offer) => Boolean(o.published && !o.removed);
export function pending(item: Item) {
  return item.sale
    ? item.offers.filter((o) => live(o) && item.sale?.channel !== o.channel)
    : [];
}
export function offerState(item: Item, o: Offer) {
  if (o.removed) return "Removed";
  if (item.sale)
    return item.sale.channel === o.channel
      ? "Sold"
      : live(o)
        ? "Remove listing"
        : "Closed";
  if (live(o)) return "Listed";
  if (!item.prepared) return "Draft";
  return validPrice(effective(item, o).price) ? "Prepared" : "Needs price";
}
export function updateOffer(item: Item, next: Offer) {
  return {
    ...item,
    offers: item.offers.map((o) => (o.channel === next.channel ? next : o)),
  };
}
export function confirmListing(
  item: Item,
  channel: Channel,
  link: string,
): Item {
  const o = item.offers.find((o) => o.channel === channel);
  if (!o || offerState(item, o) !== "Prepared")
    throw new Error("Check the current listing status first.");
  if (link && !validManualUrl(channel, link))
    throw new Error("Use an official listing link or leave it blank.");
  return updateOffer(item, { ...o, published: new Date().toISOString(), link });
}
export function recordSale(item: Item, sale: Sale): Item {
  if (item.sale || !validPrice(sale.amount) || !sale.date)
    throw new Error("Check the sale date, amount and item status.");
  return { ...item, sale };
}
export function removeListing(item: Item, o: Offer) {
  if (!live(o) || item.sale?.channel === o.channel)
    throw new Error("Check the listing status first.");
  return updateOffer(item, { ...o, removed: new Date().toISOString() });
}
export function listingFields(item: Item, o: Offer) {
  const data = effective(item, o);
  return [
    ["Title", data.title],
    ["Description", data.description],
    ["Price (" + data.currency + ")", data.price],
    ["Category", item.category],
    ["Brand", item.brand],
    ["Size", item.size],
    ["Condition", item.condition],
    ["Color", item.color],
    ["Material", item.material],
    ["SKU", item.sku],
  ].filter(([, value]) => value.trim());
}
export function listingText(item: Item, o: Offer) {
  return listingFields(item, o)
    .map(([label, value]) => label + "\n" + value)
    .join("\n\n");
}
export function forTemplate(item: Item, channel: Channel): ExportItem {
  const offer = item.offers.find((o) => o.channel === channel);
  if (
    !offer ||
    offerState(item, offer) !== "Prepared" ||
    effective(item, offer).currency !== "USD"
  ) {
    throw new Error(
      "Choose prepared, unlisted USD listings for this marketplace.",
    );
  }
  const { id, title, description, brand, size, color, material, sku } = item;
  return {
    id,
    title,
    description,
    brand,
    size,
    color,
    material,
    sku,
    quantity: 1,
    default_price: Number(item.price),
    original_retail_price:
      item.retail && item.currency === "USD" ? Number(item.retail) : null,
    status: "active",
    sold_at: null,
    deletion_pending: false,
    selected_marketplaces: [channel],
    photoCount: item.photos.length,
    photoFormats: item.photos.map(() => "jpg"),
    listings: [
      {
        marketplace: channel,
        title_override: offer.title.trim() || null,
        description_override: offer.description.trim() || null,
        price_override: offer.price ? Number(offer.price) : null,
        status: "ready",
        connection_id: null,
        external_listing_id: null,
        external_state: null,
        manual_published_at: null,
        manual_removed_at: null,
        delisting_status: "none",
      },
    ],
  };
}
export const columns = [
  "title",
  "description",
  "price",
  "currency",
  "brand",
  "category",
  "condition",
  "size",
  "color",
  "material",
  "sku",
  "location",
  "retail",
] as const;
export function inventoryCsv(items: Item[]) {
  return writeCsv([
    [
      ...columns,
      "status",
      "sale date",
      "sold on",
      "sale price",
      "sale currency",
      "pending removals",
    ],
    ...items.map((i) => [
      ...columns.map((k) => i[k]),
      i.sale ? "sold" : i.prepared ? "active" : "draft",
      i.sale?.date ?? "",
      i.sale?.channel ?? "",
      i.sale?.amount ?? "",
      i.sale?.currency ?? "",
      pending(i)
        .map((o) => o.channel)
        .join(", "),
    ]),
  ]);
}
export function importDrafts(csv: string): Item[] {
  const [headers, ...rows] = parseCsv(csv);
  const keys = headers.map((s) => s.trim().toLowerCase());
  if (!keys.includes("title") || new Set(keys).size !== keys.length)
    throw new Error("Include a title header and remove duplicate columns.");
  const items = rows
    .filter((row) => row.some((v) => v.trim()))
    .map((row, n) => {
      const item = blankItem();
      const get = (key: string) => row[keys.indexOf(key)]?.trim() ?? "";
      for (const k of columns) if (k !== "currency") item[k] = get(k);
      const currency = get("currency") || "USD";
      if (
        !item.title ||
        item.title.length > 250 ||
        (item.price && !validPrice(item.price)) ||
        (item.retail && !validPrice(item.retail)) ||
        !currencies.includes(currency as Currency) ||
        get("status").toLowerCase() === "sold" ||
        columns.some((k) => get(k).length > (k === "description" ? 10000 : 250))
      ) {
        throw new Error(
          "Review row " +
            (n + 2) +
            ". Use a title, supported currency, positive prices and unsold items.",
        );
      }
      return { ...item, currency: currency as Currency };
    });
  if (!items.length || items.length > 500)
    throw new Error("Import between 1 and 500 items at a time.");
  return items;
}
