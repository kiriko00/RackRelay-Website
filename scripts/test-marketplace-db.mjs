// Optional isolated PostgreSQL test. Never connects to Supabase or reads env.
import assert from "node:assert/strict";
import { readFile,readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath,pathToFileURL } from "node:url";
if(!process.argv[2])throw new Error("Pass an absolute path to an isolated PGlite module.");
const {PGlite}=await import(pathToFileURL(process.argv[2]).href),db=new PGlite();
const root=fileURLToPath(new URL("../",import.meta.url));
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",item="33333333-3333-4333-8333-333333333333",ebayConnection="44444444-4444-4444-8444-444444444444",etsyConnection="55555555-5555-4555-8555-555555555555",ebayRun="66666666-6666-4666-8666-666666666666",etsyRun="77777777-7777-4777-8777-777777777777",delistRun="88888888-8888-4888-8888-888888888888",statusRun="99999999-9999-4999-8999-999999999999";
async function asUser(id){await db.exec("reset role;set role authenticated;");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function asServer(){await db.exec("reset role;set role service_role;");}
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;
    alter table storage.objects enable row level security;
    grant usage on schema auth,storage,public to authenticated,anon,service_role;
    grant select,insert,update,delete on storage.objects to authenticated,service_role;
    alter default privileges in schema public grant select,insert,update,delete on tables to service_role;
    insert into auth.users values('${owner}'),('${other}');`);
  const files=(await readdir(resolve(root,"supabase/migrations"))).filter(f=>f.endsWith(".sql")).sort();
  const boundary="20261123183000_marketplace_integrations.sql";
  for(const file of files.filter(f=>f<boundary))await db.exec(await readFile(resolve(root,"supabase/migrations",file),"utf8"));
  // Upgrade a populated pre-integration schema, including legacy external IDs,
  // photo metadata and a manual sale. This is not an empty-schema-only test.
  const legacy="12345678-1234-4234-8234-123456789012",legacySale="12345678-1234-4234-8234-123456789013";
  await asUser(owner);
  await db.query("select public.create_inventory_item($1,$2,$3,$4)",[legacy,{title:"Existing deployed item",quantity:1},[{marketplace:"ebay",status:"ready",missing_fields:[],marketplace_specifics:{}}],[{storage_path:`${owner}/${legacy}/existing.jpg`,sort_order:0}]]);
  const legacyListing=(await db.query("select id from public.marketplace_listings where item_id=$1",[legacy])).rows[0].id;
  await db.query("update public.marketplace_listings set external_listing_id='legacy-live',status='live' where id=$1",[legacyListing]);
  const legacyRevision=(await db.query("select revision from public.inventory_items where id=$1",[legacy])).rows[0].revision;
  await db.query("select public.record_inventory_sale($1,$2,$3,$4)",[legacy,legacySale,legacyRevision,{marketplace_listing_id:legacyListing,sale_price:25,sold_at:"2026-01-01T00:00:00Z"}]);
  await db.exec("reset role");
  const legacyManual="12345678-1234-4234-8234-123456789014";
  for(const file of files.filter(f=>f>=boundary)){
    await db.exec(await readFile(resolve(root,"supabase/migrations",file),"utf8"));
    if(file===boundary){
      await asUser(owner);
      await db.query("select public.create_inventory_item($1,$2,$3,$4)",[legacyManual,{title:"Pre-existing manual confirmation",quantity:1},[{marketplace:"poshmark",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
      const l=(await db.query("select id from public.marketplace_listings where item_id=$1",[legacyManual])).rows[0].id;
      await db.query("select public.record_manual_listing($1,'https://poshmark.com/listing/legacy-test')",[l]);
      await db.exec("reset role");
    }
  }
  await asUser(owner);
  assert.equal((await db.query("select title,status from public.inventory_items where id=$1",[legacy])).rows[0].title,"Existing deployed item");
  assert.equal((await db.query("select external_listing_id from public.marketplace_listings where id=$1",[legacyListing])).rows[0].external_listing_id,"legacy-live");
  assert.equal((await db.query("select currency,source_connection_id from public.sales where id=$1",[legacySale])).rows[0].currency,"USD");
  assert.equal((await db.query("select count(*)::int n from public.item_photos where item_id=$1",[legacy])).rows[0].n,1);
  const backfilled=(await db.query("select manual_published_at,manual_listing_url,external_state from public.marketplace_listings where item_id=$1",[legacyManual])).rows[0];
  assert(backfilled.manual_published_at);assert.equal(backfilled.manual_listing_url,"https://poshmark.com/listing/legacy-test");assert.equal(backfilled.external_state,"manually_confirmed_live");
  console.log(`${files.length} migrations applied to isolated PostgreSQL only.`);
  await asUser(owner);
  await db.query("select public.create_inventory_item($1,$2,$3,$4)",[item,{title:"Jacket",quantity:1,default_price:85},[{marketplace:"ebay",status:"ready",missing_fields:[],marketplace_specifics:{}},{marketplace:"etsy",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
  const listings=(await db.query("select id,marketplace from public.marketplace_listings where item_id=$1 order by marketplace",[item])).rows,ebay=listings[0].id,etsy=listings[1].id;
  await asServer();
  await db.query("insert into public.marketplace_connections(id,user_id,marketplace,environment,connection_status,encrypted_access_token) values($1,$3,'ebay','sandbox','connected','TEST_ONLY_CIPHERTEXT'),($2,$3,'etsy','production','connected','TEST_ONLY_CIPHERTEXT')",[ebayConnection,etsyConnection,owner]);
  await asUser(owner);
  assert.equal((await db.query("select id,connection_status from public.marketplace_connections")).rows.length,2);
  await assert.rejects(db.query("select encrypted_access_token from public.marketplace_connections"),/permission denied/);
  for(const column of ["encrypted_refresh_token","encrypted_webhook_secret","refresh_lock","refresh_locked_at"])
    await assert.rejects(db.query(`select ${column} from public.marketplace_connections`),/permission denied/);
  await assert.rejects(db.query("select to_jsonb(c) from public.marketplace_connections c"),/permission denied/);
  await assert.rejects(db.query("select * from public.marketplace_connections"),/permission denied/);
  await assert.rejects(db.query("update public.marketplace_connections set connection_status='connected'"),/permission denied/);
  await assert.rejects(db.query("select * from public.marketplace_oauth_states"),/permission denied/);
  await assert.rejects(db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'publish')",[owner,ebay,ebayRun,ebayConnection]),/permission denied/);
  await asUser(other);
  assert.equal((await db.query("select id from public.marketplace_connections")).rows.length,0);
  const otherItem="dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  await db.query("select public.create_inventory_item($1,$2,$3,$4)",[otherItem,{title:"Other seller",quantity:1},[{marketplace:"ebay",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
  await assert.rejects(db.query("update public.marketplace_listings set connection_id=$1 where item_id=$2",[ebayConnection,otherItem]),/Owned connection unavailable/);
  await assert.rejects(db.query("insert into public.sales(item_id,sale_channel,sale_price,source_connection_id,source_event_id) values($1,'ebay',10,$2,'forged-event')",[otherItem,ebayConnection]),/server-only/);
  await asServer();
  await assert.rejects(db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'publish')",[other,ebay,ebayRun,ebayConnection]),/Owned listing unavailable/);
  await db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'publish')",[owner,ebay,ebayRun,ebayConnection]);
  await assert.rejects(db.query("select public.claim_marketplace_operation($1,$2,gen_random_uuid(),$3,'publish')",[owner,ebay,ebayConnection]),/already live, pending|duplicate key/);
  await asUser(owner);
  await assert.rejects(db.query("update public.inventory_items set title='Racing edit' where id=$1",[item]),/before editing/);
  await assert.rejects(db.query("update public.marketplace_listings set title_override='Racing override' where id=$1",[ebay]),/before editing/);
  await db.query("update public.marketplace_listings set provider_references='{}' where id=$1",[ebay]); // Equal values do not discard history.
  await assert.rejects(db.query("update public.marketplace_listings set provider_references='{\"offerId\":\"forged\"}' where id=$1",[ebay]),/server-only/);
  await assert.rejects(db.query("delete from public.marketplace_listings where id=$1",[ebay]),/history must be retained/);
  await assert.rejects(db.query("delete from public.inventory_items where id=$1",[item]),/before permanent deletion/);
  await asServer();
  await db.query("select public.finish_marketplace_operation($1,$2,$3)",[owner,ebayRun,{externalId:"ebay-live",url:"https://www.sandbox.ebay.com/itm/ebay-live",state:"live",refs:{offerId:"offer"}}]);
  await assert.rejects(db.query("select public.claim_marketplace_operation($1,$2,gen_random_uuid(),$3,'publish')",[owner,ebay,ebayConnection]),/already live, pending/);
  assert.equal((await db.query("select status from public.inventory_items where id=$1",[item])).rows[0].status,"active");
  await db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'publish')",[owner,etsy,etsyRun,etsyConnection]);
  await assert.rejects(db.query("select public.record_marketplace_sale($1,'cross-owner',$2,10,'USD',now())",[ebayConnection,(await db.query("select id from public.marketplace_listings where item_id=$1",[otherItem])).rows[0].id]),/Owned listing unavailable/);
  const soldAt="2026-01-01T00:00:00Z";
  await db.query("select public.record_marketplace_sale($1,$2,$3,$4,$5,$6)",[ebayConnection,"order:line",ebay,85,"USD",soldAt]);
  await db.query("select public.record_marketplace_sale($1,$2,$3,$4,$5,$6)",[ebayConnection,"order:line",ebay,85,"USD",soldAt]);
  assert.equal((await db.query("select count(*)::integer n from public.sales where item_id=$1",[item])).rows[0].n,1,"duplicate webhook/poll events cannot duplicate a sale");
  const finished=(await db.query("select public.finish_marketplace_operation($1,$2,$3) result",[owner,etsyRun,{externalId:"etsy-live",state:"live",refs:{listingId:"etsy-live"}}])).rows[0].result;
  assert.equal(finished.needs_delist,true,"a late publish response must create delisting work");
  assert.equal((await db.query("select status from public.inventory_items where id=$1",[item])).rows[0].status,"sold");
  assert.equal((await db.query("select status from public.marketplace_listings where id=$1",[ebay])).rows[0].status,"sold");
  let destination=(await db.query("select * from public.marketplace_listings where id=$1",[etsy])).rows[0];assert.equal(destination.status,"live");assert.equal(destination.delisting_status,"required");
  const conflict=(await db.query("select public.record_marketplace_sale($1,$2,$3,$4,$5,$6) result",[etsyConnection,"other-order:line",etsy,80,"EUR",soldAt])).rows[0].result;assert.equal(conflict.conflict,true);assert.equal((await db.query("select count(*)::integer n from public.sales where item_id=$1",[item])).rows[0].n,1);
  await db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'delist')",[owner,etsy,delistRun,etsyConnection]);
  await db.query("select public.finish_marketplace_operation($1,$2,$3)",[owner,delistRun,{externalId:"etsy-live",state:"publishing",refs:{}}]);
  destination=(await db.query("select * from public.marketplace_listings where id=$1",[etsy])).rows[0];assert.equal(destination.delisting_status,"pending","asynchronous acceptance is not confirmed removal");
  await db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'status')",[owner,etsy,statusRun,etsyConnection]);
  await db.query("select public.finish_marketplace_operation($1,$2,$3)",[owner,statusRun,{externalId:"etsy-live",state:"delisted",refs:{}}]);
  assert.equal((await db.query("select delisting_status from public.marketplace_listings where id=$1",[etsy])).rows[0].delisting_status,"succeeded");
  // Both external destinations are resolved: existing owner deletion must still
  // work through sales/listing cascades and SET NULL attribution triggers.
  await asUser(owner);
  const deleteRevision=(await db.query("select revision from public.inventory_items where id=$1",[item])).rows[0].revision;
  await db.query("select public.inventory_lifecycle($1,$2,'delete_begin')",[item,deleteRevision]);
  await db.query("select public.inventory_lifecycle($1,$2,'delete_finish')",[item,deleteRevision]);
  assert.equal((await db.query("select id from public.inventory_items where id=$1",[item])).rows.length,0);
  const vintedConnection="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",pendingItem="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  await asUser(owner);
  await db.query("select public.create_inventory_item($1,$2,$3,$4)",[pendingItem,{title:"Vinted pending order",quantity:1,default_price:99},[{marketplace:"vinted",status:"ready",missing_fields:[],marketplace_specifics:{}},{marketplace:"ebay",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
  await asServer();
  await db.query("insert into public.marketplace_connections(id,user_id,marketplace,environment,connection_status) values($1,$2,'vinted','sandbox','connected')",[vintedConnection,owner]);
  await db.query("update public.marketplace_listings set connection_id=$1,external_listing_id='vinted-pending',status='live' where item_id=$2 and marketplace='vinted'",[vintedConnection,pendingItem]);
  const vinted=(await db.query("select id from public.marketplace_listings where item_id=$1 and marketplace='vinted'",[pendingItem])).rows[0].id;
  await db.query("update public.marketplace_listings set connection_id=$1,external_listing_id='other-live',status='live' where item_id=$2 and marketplace='ebay'",[ebayConnection,pendingItem]);
  await db.query("select public.record_pending_marketplace_sale($1,$2)",[vintedConnection,vinted]);
  await db.query("select public.record_pending_marketplace_sale($1,$2)",[vintedConnection,vinted]);
  assert.equal((await db.query("select status from public.inventory_items where id=$1",[pendingItem])).rows[0].status,"sold");
  assert.equal((await db.query("select count(*)::integer n from public.sales where item_id=$1",[pendingItem])).rows[0].n,0,"signed price-less event must not invent a financial sale");
  assert.equal((await db.query("select delisting_status from public.marketplace_listings where item_id=$1 and marketplace='ebay'",[pendingItem])).rows[0].delisting_status,"required");
  await db.query("select public.record_marketplace_sale($1,$2,$3,$4,$5,$6)",[vintedConnection,"vinted-order:item",vinted,79,"EUR",soldAt]);
  await db.query("select public.record_marketplace_sale($1,$2,$3,$4,$5,$6)",[vintedConnection,"vinted-order:item",vinted,79,"EUR",soldAt]);
  const actual=(await db.query("select sale_price,currency from public.sales where item_id=$1",[pendingItem])).rows;assert.equal(actual.length,1);assert.equal(actual[0].currency,"EUR");assert.equal(Number(actual[0].sale_price),79);
  const asyncItem="aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  await asUser(owner);await db.query("select public.create_inventory_item($1,$2,$3,$4)",[asyncItem,{title:"Pending listing",quantity:1},[{marketplace:"vinted",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
  await asServer();
  const asyncListing=(await db.query("select id from public.marketplace_listings where item_id=$1",[asyncItem])).rows[0].id;
  const asyncRun="aaaa2222-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  await db.query("select public.claim_marketplace_operation($1,$2,$3,$4,'publish')",[owner,asyncListing,asyncRun,vintedConnection]);
  await db.query("select public.finish_marketplace_operation($1,$2,$3)",[owner,asyncRun,{externalId:"accepted-item",state:"publishing",refs:{itemId:"accepted-item"}}]);
  await assert.rejects(db.query("select public.claim_marketplace_operation($1,$2,gen_random_uuid(),$3,'publish')",[owner,asyncListing,vintedConnection]),/already live, pending/);
  await asUser(owner);
  await assert.rejects(db.query("update public.marketplace_listings set provider_references='{}',external_listing_id=null where id=$1",[asyncListing]),/server-only/);
  await assert.rejects(db.query("update public.marketplace_listings set status='ready' where id=$1",[asyncListing]),/server-only/);
  await assert.rejects(db.query("update public.marketplace_listings set marketplace='poshmark',connection_id=null,provider_references='{}',external_listing_id=null where id=$1",[asyncListing]),/server-only/);
  const manual="cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  await asUser(owner);await db.query("select public.create_inventory_item($1,$2,$3,$4)",[manual,{title:"Manual item",quantity:1},[{marketplace:"poshmark",status:"ready",missing_fields:[],marketplace_specifics:{}}],[]]);
  const manualListing=(await db.query("select id from public.marketplace_listings where item_id=$1",[manual])).rows[0].id;
  await assert.rejects(db.query("select public.record_manual_listing($1,$2)",[manualListing,"https://attacker.test/listing"]),/Invalid manual/);
  await asUser(other);await assert.rejects(db.query("select public.record_manual_listing($1,$2)",[manualListing,"https://poshmark.com/listing/test-only"]),/unavailable/);
  await asUser(owner);await db.query("select public.record_manual_listing($1,$2)",[manualListing,"https://poshmark.com/listing/test-only"]);
  const manuallyPublished=(await db.query("select external_state,manual_published_at,manual_listing_url from public.marketplace_listings where id=$1",[manualListing])).rows[0];
  assert.equal(manuallyPublished.external_state,null,"manual confirmation must not write API state");assert(manuallyPublished.manual_published_at);assert.equal(manuallyPublished.manual_listing_url,"https://poshmark.com/listing/test-only");
  const manualRevision=(await db.query("select revision from public.inventory_items where id=$1",[manual])).rows[0].revision;
  await db.query("select public.record_inventory_sale($1,$2,$3,$4)",[manual,"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",manualRevision,{marketplace_listing_id:manualListing,sale_price:45,currency:"GBP",sold_at:soldAt}]);
  assert.equal((await db.query("select currency from public.sales where item_id=$1",[manual])).rows[0].currency,"GBP","ordinary owner manual sales retain their currency");
  // Manual preparation works for all seven destinations without a connection,
  // credentials, service-role access, or changes to protected API state.
  const manualAll="aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const destinations={ebay:"https://www.ebay.com/itm/test-only",etsy:"https://www.etsy.com/listing/test-only",depop:"https://www.depop.com/products/test-only",vinted:"https://www.vinted.com/items/test-only",poshmark:"https://poshmark.com/listing/test-only",grailed:"https://www.grailed.com/listings/test-only",facebook_marketplace:"https://www.facebook.com/marketplace/item/test-only"};
  await db.query("select public.create_inventory_item($1,$2,$3,$4)",[manualAll,{title:"All manual destinations",quantity:1},Object.keys(destinations).map(marketplace=>({marketplace,status:"ready",missing_fields:[],marketplace_specifics:{}})),[]]);
  const manualRows=(await db.query("select id,marketplace from public.marketplace_listings where item_id=$1",[manualAll])).rows;
  for(const l of manualRows){await db.query("select public.record_manual_listing($1,$2)",[l.id,destinations[l.marketplace]]);await db.query("select public.record_manual_listing($1,$2)",[l.id,destinations[l.marketplace]]);}
  const editRevision=(await db.query("select revision from public.inventory_items where id=$1",[manualAll])).rows[0].revision;
  const editPayload=Object.keys(destinations).map(marketplace=>({marketplace,status:"ready",missing_fields:[],marketplace_specifics:{}}));
  await db.query("select public.update_inventory_item($1,$2,gen_random_uuid(),$3,$4,'[]'::jsonb)",[manualAll,editRevision,{title:"Edited manual master",quantity:1,default_price:30},editPayload]);
  await assert.rejects(db.query("select public.update_inventory_item($1,$2,gen_random_uuid(),$3,$4,'[]'::jsonb)",[manualAll,editRevision,{title:"Stale edit",quantity:1},editPayload]),/Item changed/);
  assert.equal((await db.query("select count(*)::int n from public.marketplace_listings where item_id=$1 and manual_published_at is not null and external_state is null and connection_id is null",[manualAll])).rows[0].n,7);
  await assert.rejects(db.query("delete from public.marketplace_listings where id=$1",[manualRows[0].id]),/history must be retained/);
  await assert.rejects(db.query("select public.record_manual_listing($1,'https://www.ebay.com.evil.test/itm/123')",[manualRows.find(l=>l.marketplace==="ebay").id]),/Invalid manual/);
  const allRevision=(await db.query("select revision from public.inventory_items where id=$1",[manualAll])).rows[0].revision;
  await db.query("select public.record_inventory_sale($1,gen_random_uuid(),$2,$3)",[manualAll,allRevision,{sale_channel:"local_pickup",sale_price:25,currency:"USD",sold_at:soldAt}]);
  assert.equal((await db.query("select count(*)::int n from public.marketplace_listings where item_id=$1 and status='live' and delisting_status='required'",[manualAll])).rows[0].n,7,"a sale must retain all seven unconfirmed manual removals");
  await asUser(other);await assert.rejects(db.query("select public.confirm_manual_removal($1)",[manualRows[0].id]),/Owned item unavailable/);
  await asUser(owner);
  for(const l of manualRows){await db.query("select public.confirm_manual_removal($1)",[l.id]);await db.query("select public.confirm_manual_removal($1)",[l.id]);}
  assert.equal((await db.query("select count(*)::int n from public.marketplace_listings where item_id=$1 and status='delisted' and manual_removed_at is not null and external_state is null",[manualAll])).rows[0].n,7,"user confirmations never become API confirmations");
  await assert.rejects(db.query("select public.confirm_manual_removal($1)",[asyncListing]),/manually managed/);
  const completedRevision=(await db.query("select revision from public.inventory_items where id=$1",[manualAll])).rows[0].revision;
  await db.query("select public.inventory_lifecycle($1,$2,'delete_begin')",[manualAll,completedRevision]);await db.query("select public.inventory_lifecycle($1,$2,'delete_finish')",[manualAll,completedRevision]);
  assert.equal((await db.query("select id from public.inventory_items where id=$1",[manualAll])).rows.length,0,"confirmed removals retain safe item deletion");
  await asServer();
  const oauth="test-only-hashed-state";
  await db.query("insert into public.marketplace_oauth_states(state_hash,user_id,marketplace,environment,browser_hash,encrypted_verifier,expires_at) values($1,$2,'etsy','production','browser-hash','test-only-ciphertext',now()+interval '10 minutes')",[oauth,owner]);
  const consume=(user=owner,browser="browser-hash",provider="etsy",env="production")=>db.query("delete from public.marketplace_oauth_states where state_hash=$1 and user_id=$2 and browser_hash=$3 and marketplace=$4 and environment=$5 and expires_at>now() returning state_hash",[oauth,user,browser,provider,env]);
  assert.equal((await consume(other)).rows.length,0);assert.equal((await consume(owner,"wrong-browser")).rows.length,0);assert.equal((await consume(owner,"browser-hash","ebay")).rows.length,0);assert.equal((await consume(owner,"browser-hash","etsy","sandbox")).rows.length,0);
  assert.equal((await consume()).rows.length,1);assert.equal((await consume()).rows.length,0,"OAuth state must be atomically single use");
  await db.query("insert into public.marketplace_oauth_states(state_hash,user_id,marketplace,environment,browser_hash,encrypted_verifier,expires_at) values($1,$2,'etsy','production','browser-hash','test-only-ciphertext',now()-interval '1 second')",[oauth,owner]);
  assert.equal((await consume()).rows.length,0,"expired OAuth state must not be consumed");
  await asUser(other);assert.equal((await db.query("select * from public.marketplace_sync_runs")).rows.length,0);assert.equal((await db.query("select * from public.marketplace_events")).rows.length,0);assert.equal((await db.query("select * from public.sales")).rows.length,0);
  await db.exec("reset role;set role anon;");await assert.rejects(db.query("select id from public.marketplace_connections"),/permission denied/);
  console.log("Marketplace DB checks passed: secret grants/RLS, ownership, operation fences, duplicate sales/events, publish/sale race, pending/confirmed delisting, Vinted amount-pending flow, manual confirmation and one-use OAuth state.");
} catch(error) {console.error(error.message);process.exitCode=1;} finally {await db.close();}
