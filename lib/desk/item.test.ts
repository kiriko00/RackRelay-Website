import test from "node:test";
import assert from "node:assert/strict";
import { accountDraft } from "./account";
import { parseSubmission } from "../listing/submission";
import {
  blankItem,
  confirmListing,
  effective,
  forTemplate,
  importDrafts,
  inventoryCsv,
  listingText,
  newOffer,
  offerState,
  pending,
  recordSale,
  removeListing,
  type Item,
} from "./item";
import { listingKit } from "./transfer";
import { backup, restore } from "./storage";

function fixture(): Item {
  return {
    ...blankItem(),
    id: crypto.randomUUID(),
    title: "Coat",
    price: "48",
    description: "Cotton",
    location: "Private bin",
    prepared: true,
    offers: [
      { ...newOffer("ebay"), price: "59", title: "Spring coat" },
      newOffer("depop"),
    ],
  };
}
test("Listing variations stay separate and missing regional prices are isolated", () => {
  const item = fixture();
  item.offers[0].price = "";
  item.offers[0].currency = "GBP";
  assert.equal(offerState(item, item.offers[0]), "Needs price");
  assert.throws(() => forTemplate(item, "ebay"));
  assert.equal(effective(item, item.offers[1]).price, "48");
  assert.equal(forTemplate(item, "depop").default_price, 48);
});
test("Publication, sales and removals require distinct transitions", () => {
  const item = fixture();
  assert.throws(() =>
    confirmListing(item, "ebay", "https://example.com/itm/1"),
  );
  const one = confirmListing(item, "ebay", "https://www.ebay.com/itm/123");
  assert.throws(() => confirmListing(one, "ebay", ""));
  assert.throws(() => forTemplate(one, "ebay"));
  assert.throws(() => accountDraft(one));
  const both = confirmListing(one, "depop", "");
  const sold = recordSale(both, {
    amount: "59",
    currency: "USD",
    channel: "ebay",
    date: "2026-12-22",
  });
  assert.throws(() => recordSale(sold, sold.sale!));
  assert.deepEqual(
    pending(sold).map((o) => o.channel),
    ["depop"],
  );
  assert.equal(pending(removeListing(sold, sold.offers[1])).length, 0);
});
test("Listing packs never include private locations or mark an item listed", async () => {
  const item = fixture();
  assert.match(listingText(item, item.offers[0]), /Spring coat/);
  const zip = await listingKit([item]);
  assert.match(await zip.text(), /depop.txt/);
  assert.doesNotMatch(await zip.text(), /Private bin/);
  assert.equal(offerState(item, item.offers[0]), "Prepared");
  assert.equal(
    JSON.stringify(forTemplate(item, "ebay")).includes("Private bin"),
    false,
  );
});
test("Account import preserves selected marketplaces and uses the existing validated draft contract", () => {
  const item = fixture();
  const form = parseSubmission(accountDraft(item), false, 0);
  assert.equal(form.marketplaces.ebay.overrides.price, "59");
  assert.equal(form.master.price, "48");
  assert.equal(JSON.stringify(form).includes("Private bin"), false);
  assert.throws(() => accountDraft({ ...item, currency: "GBP" }));
});
test("CSV imports are unsold drafts and spreadsheet formulas are escaped", () => {
  const [item] = importDrafts('title,price,sku\n"Coat, black",15,=SUM(1)');
  assert.equal(item.prepared, false);
  assert.match(inventoryCsv([item]), /"'=SUM/);
  assert.throws(() => importDrafts("title,status\nTest,sold"));
  assert.throws(() => importDrafts("title,price\nTest,-2"));
});
test("Restore avoids duplicates, retains sale history and rejects unsafe destinations", async () => {
  const item = confirmListing(fixture(), "ebay", "https://www.ebay.com/itm/1");
  const sold = recordSale(item, {
    amount: "48",
    currency: "USD",
    channel: "other",
    date: "2026-12-01",
  });
  const file = new File([await backup([sold])], "copy.json");
  assert.equal((await restore(file, []))[0].sale?.amount, "48");
  assert.deepEqual(await restore(file, [sold]), []);
  item.offers[0].link = "javascript:void(0)";
  await assert.rejects(
    restore(new File([await backup([item])], "invalid.json"), []),
  );
});
