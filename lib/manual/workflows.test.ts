import test from "node:test";
import assert from "node:assert/strict";
import { manualMarketplaces,validManualUrl,confirmationLabel,listingUrl,manualListingPrice } from "./marketplaces";
import { inventoryFilters } from "../inventory/filters";
import { readPreferences } from "../onboarding/preferences";
import { isIsolatedPublicRoute } from "../auth/routes";
import { seedDemo } from "../demo/model";
import { missingDestinations } from "../inventory/missing";
test("every supported marketplace has a safe manual destination and rejects deceptive URLs",()=>{
  for(const [provider,market]of Object.entries(manualMarketplaces)) {
    const id=provider as keyof typeof manualMarketplaces;
    assert(validManualUrl(id,`${new URL(market.url).origin}${market.listingPath}test-only`));
    for(const value of ["javascript:alert(1)","http://ebay.com/listing/1",`https://${new URL(market.url).hostname}.evil.test/listing/1`,`https://secret@${new URL(market.url).hostname}/listing/1`,market.url,`https://${new URL(market.url).hostname}:8080${market.listingPath}test-only`])assert(!validManualUrl(id,value),`${provider}: ${value}`);
  }
});
test("user confirmation and verified API outcomes never share provenance labels",()=>{
  const listing=seedDemo().items[0].marketplace_listings[0];
  assert.equal(confirmationLabel({...listing,external_state:"live",connection_id:"verified-connection"}),"Live · API confirmed");
  assert.equal(confirmationLabel({...listing,manual_published_at:"now",connection_id:null}),"Published · user confirmed");
  assert.equal(confirmationLabel({...listing,manual_removed_at:"now",manual_published_at:"now",connection_id:null}),"Removal confirmed by you");
  assert.equal(listingUrl({...listing,manual_listing_url:"javascript:alert(1)",connection_id:null}),null);
});
test("manual Vinted preparation requires an explicit regional price without USD conversion",()=>{
  const listing=seedDemo().items[0].marketplace_listings[0];
  assert.deepEqual(manualListingPrice({...listing,marketplace:"vinted"},85),{amount:null,currency:null});
  assert.deepEqual(manualListingPrice({...listing,marketplace:"vinted",marketplace_specifics:{currency:"EUR",providerPrice:"79.00"}},85),{amount:79,currency:"EUR"});
});
test("a user-confirmed live listing is not called missing because preparation metadata is incomplete",()=>{
  const item=seedDemo().items[0];
  item.marketplace_listings=item.marketplace_listings.map(l=>({...l,missing_fields:["description"]}));
  assert.equal(missingDestinations(item).length,0);
});
test("inventory query controls whitelist filters and strip filter-language punctuation",()=>{
  const filters=inventoryFilters({q:"jacket%,status.eq.sold) OR (",category:"secret",marketplace:"unapproved",sort:"drop"});
  assert.equal(filters.category,"");assert.equal(filters.marketplace,"");assert.equal(filters.sort,"newest");assert(!/[%,.()]/.test(filters.q));
  assert.equal(inventoryFilters({q:["repeated","query"]}).q,"");
});
test("onboarding preferences are optional, limited to supported marketplaces and owner scoped",()=>{
  const raw=encodeURIComponent(JSON.stringify({owner:"seller",marketplaces:["ebay","facebook","invalid"]}));
  assert.deepEqual(readPreferences(raw,"seller"),["ebay","facebook"]);assert.deepEqual(readPreferences(raw,"other"),[]);assert.deepEqual(readPreferences("%invalid","seller"),[]);
});
test("public demo route bypass cannot match workspace or API paths",()=>{
  for(const p of ["/","/privacy","/demo","/demo/inventory/abc"])assert(isIsolatedPublicRoute(p));
  for(const p of ["/demoevil","/dashboard","/inventory","/api/marketplaces","/api/inventory","/onboarding"])assert(!isIsolatedPublicRoute(p));
});
