import test from "node:test";
import assert from "node:assert/strict";
import { seedDemo,reduceDemo,restoreDemo } from "./model";
const now="2026-12-03T13:00:00Z";
test("demo publication failures are independent, retryable and do not create duplicate listings",()=>{
  const original=seedDemo(),first=reduceDemo(original,{type:"publish",id:"bag",now}),bag=first.items.find(i=>i.id==="bag")!;
  assert.equal(bag.marketplace_listings.find(l=>l.marketplace==="ebay")!.status,"live");
  assert.equal(bag.marketplace_listings.find(l=>l.marketplace==="depop")!.status,"error");
  const retry=reduceDemo(first,{type:"publish",id:"bag",now}),again=reduceDemo(retry,{type:"publish",id:"bag",now});
  assert.equal(again.items.find(i=>i.id==="bag")!.marketplace_listings.length,3);
  assert.equal(again.items.find(i=>i.id==="bag")!.marketplace_listings.find(l=>l.marketplace==="depop")!.status,"live");
  assert.equal(original.items.find(i=>i.id==="bag")!.status,"draft");
});
test("demo sales are idempotent and retain failed/manual removals until individually confirmed",()=>{
  let state=reduceDemo(seedDemo(),{type:"sale",id:"denim",provider:"local_pickup",amount:75,now});
  const item=state.items.find(i=>i.id==="denim")!;
  assert.equal(item.marketplace_listings.find(l=>l.marketplace==="ebay")!.status,"delisted");
  assert.equal(item.marketplace_listings.find(l=>l.marketplace==="depop")!.delisting_status,"error");
  assert.equal(item.marketplace_listings.find(l=>l.marketplace==="poshmark")!.delisting_status,"required");
  state=reduceDemo(state,{type:"sale",id:"denim",provider:"ebay",amount:75,now});assert.equal(state.sales.filter(s=>s.item_id==="denim").length,1);
  assert.throws(()=>reduceDemo(state,{type:"publish",id:"denim",now}),/Sold or archived/);
  assert.throws(()=>reduceDemo(state,{type:"delete",id:"denim"}),/Resolve/);
  for(const l of item.marketplace_listings.filter(l=>l.delisting_status==="error"||l.delisting_status==="required"))state=reduceDemo(state,{type:"remove",id:item.id,listingId:l.id,now});
  assert(state.items.find(i=>i.id==="denim")!.marketplace_listings.every(l=>l.delisting_status==="succeeded"));
  assert.equal(restoreDemo(JSON.stringify(state)).items.find(i=>i.id==="denim")!.status,"sold");
});
test("demo edits keep marketplace overrides independent and retain external history",()=>{
  const state=seedDemo(),item=state.items.find(i=>i.id==="bag")!,form=structuredClone(item.form);
  form.marketplaces.depop.overrides={price:"165.00",description:"A separate Depop description."};
  const edited=reduceDemo(state,{type:"save",id:item.id,form,photos:item.photos.map(p=>p.url!),now});
  const bag=edited.items.find(i=>i.id===item.id)!;
  assert.equal(bag.default_price,145);assert.equal(bag.marketplace_listings.find(l=>l.marketplace==="depop")!.price_override,165);
  assert.notEqual(bag.description,bag.marketplace_listings.find(l=>l.marketplace==="depop")!.description_override);
  const active=state.items[0],deselected=structuredClone(active.form);deselected.marketplaces.ebay.selected=false;
  assert.throws(()=>reduceDemo(state,{type:"save",id:active.id,form:deselected,photos:active.photos.map(p=>p.url!),now}),/Keep destinations/);
});
test("demo restoration rejects corrupt state and nonlocal photo URLs",()=>{
  assert.deepEqual(restoreDemo("broken"),seedDemo());
  const state=seedDemo();state.items[0].photos[0].url="/api/inventory/private/photos";
  assert.deepEqual(restoreDemo(JSON.stringify(state)),seedDemo());
  state.items[0].photos[0].url="https://provider.example.test/api";
  assert.deepEqual(restoreDemo(JSON.stringify(state)),seedDemo());
  assert.deepEqual(restoreDemo(JSON.stringify(seedDemo())),seedDemo());
});
