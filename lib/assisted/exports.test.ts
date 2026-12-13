import test from "node:test";
import assert from "node:assert/strict";
import { assistedCapabilities, assistedMethod, isImportMarketplace } from "./capabilities";
import { parseCsv, spreadsheetSafe, writeCsv } from "./csv";
import { exportItem, exportPhotoName, parseSetup, prepareExport, suggestMappings, type ExportSetup } from "./exports";
import { seedDemo } from "../demo/model";
import { zipArchive } from "../photos/archive";
import { connectorMetadata } from "../connectors/config";

function fixture() {
  const record = structuredClone(seedDemo().items[0]);
  record.id = "11111111-1111-4111-8111-111111111111";
  record.sku = "JACKET-001"; record.default_price = 80; record.original_retail_price = 120;
  record.selected_marketplaces = ["ebay", "depop", "poshmark"];
  record.marketplace_listings = ["ebay", "depop", "poshmark"].map(provider => ({ ...record.marketplace_listings[0], marketplace: provider as "ebay" | "depop" | "poshmark", status: "ready", connection_id: null, external_listing_id: null, external_state: null, title_override: "Marketplace jacket", description_override: 'Blue denim, "vintage"\nMeasurements on request.', price_override: 75, manual_published_at: null, manual_removed_at: null, delisting_status: "none" }));
  record.purchase_cost = 987.65;
  record.item_photos = [0,1].map(index => ({ id: `photo-${index}`, item_id: record.id, storage_path: `owner/${record.id}/photo-${index}.jpg`, sort_order: index, created_at: record.created_at }));
  return exportItem(record);
}
// These are documented FIELD EXCERPTS, not downloaded/account-certified files.
// eBay official draft field table: pages.ebay.com/sh/reports/help/create-listings-bulk/
const ebayHeaders = "Action,Custom label (SKU),Category ID,Title,Description,Quantity,Start price";
function ebaySetup(item = fixture()): ExportSetup {
  return { provider: "ebay", template: `${ebayHeaders}\r\nDraft,OLD-SKU,123,DO NOT COPY EXAMPLE,,,\r\n`, headerRow: 0, mappings: suggestMappings("ebay", parseCsv(ebayHeaders)[0]), values: { [item.id]: { "2": "57988" } }, mode: "draft", eligible: true, reviewed: true, liveAcknowledged: false };
}
function poshSetup(item = fixture()): ExportSetup {
  // Two-header structure plus field labels documented by Poshmark. Synthetic
  // first row: official seller template still required in the actual UI.
  const template = "Listing Details,,,,,,,,,,,,\r\nSKU,Title,Description,Department,Category,Quantity,Size,Original Price,Listing Price,Availability,Primary Image,Alt Image 1,Other Info\r\n";
  return { ...ebaySetup(item), provider: "poshmark", template, headerRow: 1, mappings: suggestMappings("poshmark", parseCsv(template)[1]), values: { [item.id]: { "3": "Men", "4": "Men Jackets & Coats" } } };
}

test("capability selection respects account eligibility, API priority and template setup", () => {
  for (const [provider, capability] of Object.entries(assistedCapabilities)) {
    const p = provider as keyof typeof assistedCapabilities;
    assert.equal(capability.prefilledLink, false);
    assert.equal(new URL(capability.sellerUrl).search, "");
    assert.equal(assistedMethod(p).method, "manual");
    assert.equal(assistedMethod(p, { apiReady: true }).method, capability.apiPublishing ? "api" : "manual");
    assert.equal(capability.apiPublishing, connectorMetadata[p].implemented.includes("create"));
    assert.equal(assistedMethod(p, { unavailable: true }).method, "unavailable");
  }
  assert.deepEqual(assistedMethod("poshmark", { importEligible: true }), { method: "file-import", setupRequired: true });
  assert.deepEqual(assistedMethod("depop", { importEligible: true, templateReady: true }), { method: "file-import", setupRequired: false });
  assert.equal(assistedMethod("etsy", { importEligible: true }).method, "manual");
  assert(!isImportMarketplace("facebook_marketplace"));
});
test("CSV handles commas, quotes, Unicode, CRLF and multiline descriptions", () => {
  const rows = [["Title", "Description"], ["Café, jacket", 'He said "blue"\r\nWith pockets']];
  assert.deepEqual(parseCsv(writeCsv(rows)), rows);
  assert.deepEqual(parseCsv('\uFEFF"A","B"\n"x",""'), [["A", "B"], ["x", ""]]);
  for (const invalid of ['"unclosed', 'x"bad,y', '"closed"x,y', "PK\0workbook"]) assert.throws(() => parseCsv(invalid));
  assert.throws(() => parseCsv("x".repeat(512 * 1024 + 1)));
});
test("CSV formula defense covers whitespace/control bypasses and preserves safe numbers", () => {
  for (const value of ["=WEBSERVICE(1)", "+SUM(1)", "-1+2", "@SUM(1)", " \t=1", "\r=1", "\u0001=1", "\nhello"]) assert.equal(spreadsheetSafe(value), `'${value}`);
  assert.equal(spreadsheetSafe("75.00"), "75.00");
  assert.equal(spreadsheetSafe("Blue - jacket"), "Blue - jacket");
});
test("documented eBay draft fields retain exact headers and use independent marketplace overrides", () => {
  const item = fixture(), plan = prepareExport([item], ebaySetup(item));
  assert.deepEqual(plan.issues, []);
  const rows = parseCsv(plan.csv);
  assert.deepEqual(rows[0], parseCsv(ebayHeaders)[0]);
  assert.deepEqual(rows[1].slice(0, 5), ["Draft", "JACKET-001", "57988", "Marketplace jacket", 'Blue denim, "vintage"\nMeasurements on request.']);
  assert.equal(rows[1][6], "75.00");
  assert(!plan.csv.includes("987.65") && !plan.csv.includes("DO NOT COPY EXAMPLE"));
});
test("bulk exports preserve item order, independent prices and unique SKUs", () => {
  const a = fixture(), b = { ...structuredClone(a), id: "22222222-2222-4222-8222-222222222222", sku: "BAG-002" };
  b.listings[0].price_override = 145;
  const setup = ebaySetup(a); setup.values[b.id] = { "2": "169291" };
  const plan = prepareExport([b, a], setup);
  assert.deepEqual(plan.issues, []); assert.equal(plan.rows[0][6], "145.00"); assert.equal(plan.rows[1][6], "75.00");
  b.sku = a.sku!; assert(prepareExport([a, b], setup).issues.some(i => i.message.includes("unique SKU")));
});
test("missing required mappings and unverified taxonomy block export before file creation", () => {
  const item = fixture(), setup = ebaySetup(item);
  setup.values = {}; assert.equal(prepareExport([item], setup).csv, "");
  setup.values[item.id] = { "2": "clothing" }; assert(prepareExport([item], setup).issues.some(i => i.message.includes("numeric category")));
  setup.mappings[0].field = "custom"; setup.values[item.id]["0"] = "Add";
  assert(prepareExport([item], setup).issues.some(i => i.message.includes("action")));
});
test("non-USD eBay metadata and formula-like template headers are rejected", () => {
  const item = fixture(), setup = ebaySetup(item);
  setup.template = setup.template.replace("Action,", "Action(Currency=EUR),");
  assert(prepareExport([item], setup).issues.some(i => i.message.includes("Only USD")));
  setup.template = setup.template.replace("Title", "=DANGEROUS");
  assert.throws(() => prepareExport([item], setup), /formula-like/);
});
test("account-specific category headers work only through explicit mapping and are preserved", () => {
  const item = fixture(), setup = ebaySetup(item);
  setup.template = setup.template.replace("Category ID", "Account category field");
  const plan = prepareExport([item], setup);
  assert.deepEqual(plan.issues, []);
  assert.equal(parseCsv(plan.csv)[0][2], "Account category field");
  setup.mappings[2].field = "blank"; assert.equal(prepareExport([item], setup).csv, "");
});
test("Poshmark default export preserves two header rows, drafts and blank image fields", () => {
  const item = fixture(), setup = poshSetup(item), plan = prepareExport([item], setup);
  assert.deepEqual(plan.issues, []);
  const rows = parseCsv(plan.csv); assert.deepEqual(rows.slice(0, 2), parseCsv(setup.template));
  assert.equal(rows[2][9], "Draft"); assert.equal(rows[2][10], ""); assert.equal(rows[2][11], ""); assert.equal(rows[2][12], "");
  setup.eligible = false; assert.equal(prepareExport([item], setup).csv, "");
});
test("Poshmark computer-photo export requires conscious publication and valid whole prices", () => {
  const item = fixture(), setup = poshSetup(item); setup.mode = "photos-zip";
  assert(prepareExport([item], setup).issues.some(i => i.message.includes("publish immediately")));
  setup.liveAcknowledged = true; const plan = prepareExport([item], setup);
  assert.deepEqual(plan.issues, []); assert.equal(plan.rows[0][9], "For Sale"); assert.equal(plan.rows[0][10], "JACKET-001-CS");
  assert.equal(plan.rows[0][11], "JACKET-001-1");
  item.photoFormats = ["webp"]; assert.equal(prepareExport([item], setup).csv, ""); item.photoFormats = ["jpg"];
  item.listings[2].price_override = 75.5; assert.equal(prepareExport([item], setup).csv, "");
});
test("Poshmark photo names follow documented SKU/cover/alternate order without exposing paths", () => {
  const item = fixture();
  assert.equal(exportPhotoName(item, 0, "private/path/image.jpeg", true), "JACKET-001-CS.jpeg");
  assert.equal(exportPhotoName(item, 1, "private/path/image.png", true), "JACKET-001-1.png");
  assert.throws(() => exportPhotoName(item, 1, "image.webp", true), /JPEG or PNG/);
  item.sku = "../bad"; assert.throws(() => exportPhotoName(item, 0, "image.jpg", true));
});
test("Depop requires explicitly mapped seller-provided columns, not invented defaults", () => {
  const item = fixture(), setup = ebaySetup(item);
  setup.provider = "depop"; setup.template = "Seller column A,Seller column B,Seller column C\n";
  setup.mappings = suggestMappings("depop", parseCsv(setup.template)[0]);
  assert(setup.mappings.every(m => m.field === "blank"));
  assert.equal(prepareExport([item], setup).csv, "");
  setup.mappings = ["title", "description", "price"].map(field => ({ field: field as "title" | "description" | "price", required: true }));
  assert.deepEqual(prepareExport([item], setup).rows[0], ["Marketplace jacket", 'Blue denim, "vintage"\nMeasurements on request.', "75.00"]);
});
test("exports do not mutate internal statuses; sold/active external outcomes are blocked", () => {
  const item = fixture(), setup = ebaySetup(item), before = JSON.stringify(item);
  prepareExport([item], setup); prepareExport([item], setup);
  assert.equal(JSON.stringify(item), before);
  for (const patch of [{ status: "sold" as const }, { deletion_pending: true }, { status: "archived" as const }]) assert.equal(prepareExport([{ ...item, ...patch }], setup).csv, "");
  for (const patch of [{ status: "live" as const }, { connection_id: "connection" }, { external_listing_id: "external" }, { delisting_status: "pending" as const }]) {
    const changed = structuredClone(item); Object.assign(changed.listings[0], patch); assert.equal(prepareExport([changed], setup).csv, "");
  }
});
test("private URLs and untrusted export requests fail closed", () => {
  const item = fixture(), setup = ebaySetup(item);
  setup.mappings[4] = { field: "custom", required: false }; setup.values[item.id]["4"] = "https://private.example/storage/v1/object/sign/photos?token=secret";
  assert.equal(prepareExport([item], setup).csv, "");
  for (const input of [null, [], { ...setup, provider: "vinted" }, { ...setup, mappings: [{ field: "purchase_cost", required: false }] }, { ...setup, headerRow: 11 }]) assert.throws(() => parseSetup(input));
  assert.deepEqual(parseSetup(ebaySetup()), ebaySetup());
  assert(!Object.hasOwn(item, "purchase_cost") && !Object.hasOwn(item, "item_photos"));
});
test("bulk ZIP supports more than one item's photos and rejects colliding filenames", () => {
  const files = Array.from({ length: 24 }, (_, i) => ({ name: `ITEM-${i}-CS.jpg`, bytes: new Uint8Array([i]) }));
  const zip = zipArchive(files), view = new DataView(zip.buffer);
  assert.equal(view.getUint16(zip.length - 12, true), 24);
  assert.throws(() => zipArchive([files[0], files[0]]), /duplicate/);
  assert.throws(() => zipArchive([{ name: "../private.jpg", bytes: new Uint8Array() }]));
});
test("repeated long-text mappings cannot exceed the bounded CSV export size", () => {
  const items = Array.from({ length: 24 }, (_, i) => ({ ...fixture(), id: `${String(i).padStart(8,"0")}-1111-4111-8111-111111111111`, sku: `ITEM-${i}` }));
  items.forEach(item => { item.listings[0].description_override = "x".repeat(4000); });
  const setup = ebaySetup(items[0]);
  setup.template = ["Action", "Category ID", ...Array.from({ length: 148 }, (_, i) => `Seller column ${i}`)].join(",");
  setup.mappings = [{ field: "draft", required: true }, { field: "category", required: true }, ...Array.from({ length: 148 }, () => ({ field: "description" as const, required: false }))];
  setup.values = Object.fromEntries(items.map(item => [item.id, { "1": "57988" }]));
  const plan = prepareExport(items, setup); assert.equal(plan.csv, ""); assert(plan.issues.some(i => i.message.includes("8 MB")));
});
