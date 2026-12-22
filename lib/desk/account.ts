import { emptyForm } from "../listing/config";
import { categories } from "../listing/types";
import type { Item } from "./item";

// Only copy eligible drafts. A listing identity, confirmation, storage
// location or sale must never be inferred from browser data.
export function accountDraft(item: Item) {
  if (item.sale || item.offers.some((o) => o.published || o.removed))
    throw new Error("Already listed or sold. Keep tracking this item here.");
  if (
    item.currency !== "USD" ||
    item.offers.some((o) => o.currency && o.currency !== "USD")
  )
    throw new Error("The cloud workspace currently accepts USD drafts only.");
  const form = emptyForm();
  const {
    title,
    description,
    price,
    brand,
    size,
    color,
    material,
    condition,
    sku,
    retail,
  } = item;
  const category = categories.find((v) => v === item.category);
  if (
    (item.category && !category) ||
    ![
      "",
      "New with tags",
      "New without tags",
      "Excellent",
      "Good",
      "Fair",
    ].includes(condition)
  )
    throw new Error(
      "Edit the category or condition to match cloud options first.",
    );
  Object.assign(form.master, {
    title,
    description,
    price,
    brand,
    size,
    color,
    material,
    condition,
    sku,
    retailPrice: retail,
    category: category ?? "",
  });
  for (const o of item.offers) {
    const dest =
      form.marketplaces[
        o.channel === "facebook_marketplace" ? "facebook" : o.channel
      ];
    dest.selected = true;
    if (o.title.trim()) dest.overrides.title = o.title;
    if (o.description.trim()) dest.overrides.description = o.description;
    if (o.price) dest.overrides.price = o.price;
  }
  return form;
}
