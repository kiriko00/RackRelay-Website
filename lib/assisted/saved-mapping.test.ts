import assert from "node:assert/strict";
import test from "node:test";
import { mappingStorageKey, readSavedMapping } from "./saved-mapping";

test("a saved template only restores column choices for an exact ordered header match", () => {
  const mappings = [{ field: "title", required: true }, { field: "price", required: true }];
  const saved = JSON.stringify({ headerRow: 1, headers: ["Product", "Amount"], mappings, values: { product: "private" } });
  assert.deepEqual(readSavedMapping(saved, 1, ["Product", "Amount"]), mappings);
  assert.equal(readSavedMapping(saved, 0, ["Product", "Amount"]), undefined);
  assert.equal(readSavedMapping(saved, 1, ["Amount", "Product"]), undefined);
  assert.equal(readSavedMapping(saved.replace("price", "unexpected"), 1, ["Product", "Amount"]), undefined);
  assert.equal(readSavedMapping("{", 1, ["Product", "Amount"]), undefined);
  assert.notEqual(mappingStorageKey({ provider: "poshmark", mode: "photos-zip", headerRow: 1 }), mappingStorageKey({ provider: "poshmark", mode: "draft", headerRow: 1 }));
});
