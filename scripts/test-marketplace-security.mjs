// Isolated server-service tests. No .env reads, Next server, Supabase connection,
// provider traffic, or third-party test runner. TypeScript is already installed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname,resolve } from "node:path";
import { fileURLToPath } from "node:url";
const require=createRequire(import.meta.url),ts=require("typescript");
const root=fileURLToPath(new URL("../",import.meta.url));
process.env={}; // This test process only ever uses explicit, synthetic fixtures.
let networkCalls=0;
globalThis.fetch=async()=>{networkCalls++;throw new Error("Live network is disabled in security tests");};
function fixture(stubs={}) {
  const cache=new Map();
  function load(file) {
    const key=file.replaceAll("\\","/").replace(root,"").replace(/\.ts$/,"");
    if(Object.hasOwn(stubs,key))return stubs[key];
    if(cache.has(file))return cache.get(file).exports;
    const loadedModule={exports:{}};cache.set(file,loadedModule);
    const compiled=ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
    const localRequire=specifier=>{
      if(specifier==="server-only")return {};
      if(Object.hasOwn(stubs,specifier))return stubs[specifier];
      if(specifier.startsWith("@/"))return load(resolve(root,`${specifier.slice(2)}.ts`));
      if(specifier.startsWith("."))return load(resolve(dirname(file),`${specifier}.ts`));
      // Missing mocks cannot accidentally open a Supabase/Next connection.
      if(!specifier.startsWith("node:"))throw new Error(`Unmocked dependency: ${specifier}`);
      return require(specifier);
    };
    new Function("require","module","exports",compiled)(localRequire,loadedModule,loadedModule.exports);
    return loadedModule.exports;
  }
  return path=>load(resolve(root,`${path}.ts`));
}
// Promise-like Supabase query double, retaining every filter for assertions.
function query(result,onFinish=()=>{}) {
  const calls=[];
  const value=new Proxy({}, {get(_target,name){
    if(name==="then")return (ok,bad)=>{onFinish(calls);return Promise.resolve(result).then(ok,bad);};
    return (...args)=>{calls.push([name,...args]);return value;};
  }});
  return value;
}
function configured() {
  Object.assign(process.env,{
    SUPABASE_SECRET_KEY:"TEST_ONLY_SERVER_KEY",NEXT_PUBLIC_SUPABASE_URL:"https://supabase.example.test",
    MARKETPLACE_APP_ORIGIN:"https://crosslisting.example.test",MARKETPLACE_TOKEN_ENCRYPTION_KEY:"12".repeat(32),
    RACKRELAY_APPROVED_PROVIDERS:"ebay,etsy,depop,vinted,facebook_marketplace",
    EBAY_CLIENT_ID:"TEST_ONLY",EBAY_CLIENT_SECRET:"TEST_ONLY",EBAY_RUNAME:"TEST_ONLY",
    ETSY_KEYSTRING:"TEST_ONLY",ETSY_SHARED_SECRET:"TEST_ONLY",ETSY_REDIRECT_URI:"https://crosslisting.example.test/api/marketplaces/etsy/callback",
    DEPOP_CLIENT_ID:"TEST_ONLY",DEPOP_CLIENT_SECRET:"TEST_ONLY",DEPOP_REDIRECT_URI:"https://crosslisting.example.test/api/marketplaces/depop/callback",
    VINTED_ACCESS_KEY:"TEST_ONLY",VINTED_SIGNING_KEY:"TEST_ONLY",VINTED_OWNER_USER_ID:"owner",
    META_ACCESS_TOKEN:"TEST_ONLY",META_CATALOG_ID:"TEST_ONLY",META_SELLER_ID:"TEST_ONLY",META_SELLER_NAME:"TEST_ONLY",META_GRAPH_VERSION:"v20.0",META_OWNER_USER_ID:"owner",META_PARTNER_APPROVED:"yes",
  });
}
let checks=0;
async function check(name,run) {await run();checks++;console.log(`PASS ${name}`);}

await check("all missing provider/shared credentials stop server services before database or HTTP access",async()=>{
  configured();
  const load=fixture({"lib/auth/server":{getIdentity:async()=>({id:"owner"})},"lib/connectors/server/database":{marketplaceDatabase:()=>{throw new Error("Unexpected database access");}}});
  const auth=load("lib/connectors/server/authorization"),actor=await auth.authorizeMarketplaceUser();
  const connections=load("lib/connectors/server/connections"),oauth=load("lib/connectors/server/oauth");
  const required={ebay:["EBAY_CLIENT_ID","EBAY_CLIENT_SECRET","EBAY_RUNAME"],etsy:["ETSY_KEYSTRING","ETSY_SHARED_SECRET","ETSY_REDIRECT_URI"],depop:["DEPOP_CLIENT_ID","DEPOP_CLIENT_SECRET","DEPOP_REDIRECT_URI"],vinted:["VINTED_ACCESS_KEY","VINTED_SIGNING_KEY","VINTED_OWNER_USER_ID"],facebook_marketplace:["META_ACCESS_TOKEN","META_CATALOG_ID","META_SELLER_ID","META_SELLER_NAME","META_GRAPH_VERSION","META_OWNER_USER_ID","META_PARTNER_APPROVED"]};
  for(const [provider,names]of Object.entries(required))for(const name of ["RACKRELAY_APPROVED_PROVIDERS","SUPABASE_SECRET_KEY","MARKETPLACE_APP_ORIGIN","MARKETPLACE_TOKEN_ENCRYPTION_KEY",...names]) {
    configured();delete process.env[name];
    await assert.rejects(connections.loadConnection(actor,provider),error=>error.code==="configuration");
    await assert.rejects(oauth.beginOAuth(provider,actor),error=>error.code==="configuration");
    await assert.rejects(auth.authorizeMarketplaceWebhook({provider,connectionId:"connection",raw:"{}",headers:new Headers()}),error=>error.code==="configuration");
  }
  assert.equal(networkCalls,0);
});
await check("existing Vinted/Meta connections cannot bypass a changed configured owner",async()=>{
  configured();
  const load=fixture({"lib/auth/server":{getIdentity:async()=>({id:"other"})},"lib/connectors/server/database":{marketplaceDatabase:()=>{throw new Error("Credential access must not occur");}}});
  const actor=await load("lib/connectors/server/authorization").authorizeMarketplaceUser();
  for(const provider of ["vinted","facebook_marketplace"])await assert.rejects(load("lib/connectors/server/connections").loadConnection(actor,provider),error=>error.code==="provider_owner");
  assert.equal(networkCalls,0);
});
await check("privileged listing access requires verified session and an independently scoped owner query",async()=>{
  configured();let identity={id:"owner"},queries=0;
  const load=fixture({"lib/auth/server":{getIdentity:async()=>identity},"lib/connectors/server/database":{marketplaceDatabase:()=>({from:()=>query({data:null,error:{message:"not found"}},calls=>{queries++;assert(calls.some(c=>c[0]==="eq"&&c[1]==="inventory_items.user_id"&&c[2]==="owner"));})})}});
  const actor=await load("lib/connectors/server/authorization").authorizeMarketplaceUser(),operations=load("lib/connectors/server/operations");
  await assert.rejects(operations.ownedProduct("other","listing"),error=>error.code==="authentication_required");assert.equal(queries,0);
  await assert.rejects(operations.ownedProduct(actor,"someone-elses-listing"),error=>error.code==="ownership");assert.equal(queries,1);
  identity=null;
  await assert.rejects(operations.ownedProduct(actor,"listing"),error=>error.code==="authentication_required");assert.equal(queries,1);
});
await check("bad signatures and signed wrong-tenant events cannot refresh tokens or mutate data",async()=>{
  configured();const raw=JSON.stringify({event_type:"order.paid",shop_id:999}),timestamp=String(Math.floor(Date.now()/1000));
  const {createHmac}=require("node:crypto");
  process.env.ETSY_WEBHOOK_SECRET=`whsec_${Buffer.from("TEST_ONLY_HOOK").toString("base64")}`;
  const headers=new Headers({"webhook-id":"event","webhook-timestamp":timestamp,"webhook-signature":"v1,invalid"});
  let reads=0;
  const load=fixture({"lib/auth/server":{getIdentity:async()=>null},"lib/connectors/server/database":{marketplaceDatabase:()=>({from:table=>{assert.equal(table,"marketplace_connections");return query({data:{id:"connection",user_id:"owner",metadata:{shopId:"123"},encrypted_webhook_secret:null},error:null},calls=>{reads++;assert(calls.every(c=>!["insert","update","delete","upsert"].includes(c[0])));});}})}});
  const {handleWebhook}=load("lib/connectors/server/webhooks");
  await assert.rejects(handleWebhook("etsy","connection",raw,headers),error=>error.code==="invalid_signature");
  const signature=createHmac("sha256","TEST_ONLY_HOOK").update(`event.${timestamp}.${raw}`).digest("base64");headers.set("webhook-signature",`v1,${signature}`);
  await assert.rejects(handleWebhook("etsy","connection",raw,headers),error=>error.code==="webhook_account");
  assert.equal(reads,2);assert.equal(networkCalls,0);
});
await check("privileged photo signing rejects owner-prefix traversal before Storage access",async()=>{
  const actor={ownerId:"owner"};let storageCalls=0;
  const load=fixture({
    "lib/connectors/server/authorization":{requireMarketplaceActor:async()=>"owner"},
    "lib/connectors/server/database":{marketplaceDatabase:()=>({from:table=>table==="item_photos"?query({data:[{storage_path:"owner/item/../../other/private.jpg"}],error:null}):query({data:{id:"listing",inventory_items:{id:"item"}},error:null}),storage:{from:()=>{storageCalls++;throw new Error("Forbidden Storage access");}}})},
  });
  await assert.rejects(load("lib/connectors/server/operations").ownedProduct(actor,"listing",true),error=>error.code==="photo_owner");
  assert.equal(storageCalls,0);assert.equal(networkCalls,0);
});
await check("publish reloads a checkpoint committed before its operation fence",async()=>{
  let claimed=false,published=false,loaded=0;
  const item={id:"item",user_id:"owner",status:"draft",quantity:1},base={id:"listing",item_id:"item",marketplace:"etsy",status:"error",connection_id:"connection",provider_references:{}};
  const actor={ownerId:"owner"},load=fixture({
    "lib/connectors/server/authorization":{requireMarketplaceActor:async given=>{assert.equal(given,actor);return "owner";}},
    "lib/connectors/server/connections":{loadConnection:async()=>({id:"connection"}),adapter:()=>({validate:()=>({state:"Ready"}),publish:async product=>{published=true;assert(claimed);assert.equal(product.listing.external_listing_id,"existing-draft");assert.equal(product.listing.provider_references.listingId,"existing-draft");return {state:"live",externalId:"existing-draft",refs:{listingId:"existing-draft"}};}})},
    "lib/connectors/server/database":{marketplaceDatabase:()=>({from:table=>{
      if(table==="item_photos")return query({data:[],error:null});
      assert.equal(table,"marketplace_listings");loaded++;
      return query({data:{...base,...(claimed?{external_listing_id:"existing-draft",provider_references:{listingId:"existing-draft"}}:{}),inventory_items:item},error:null});
    },rpc:async name=>{if(name==="claim_marketplace_operation"){claimed=true;return {error:null};}assert.equal(name,"finish_marketplace_operation");return {data:{needs_delist:false},error:null};}})},
  });
  await load("lib/connectors/server/operations").operateListing(actor,"listing","publish");assert(published);assert.equal(loaded,2);assert.equal(networkCalls,0);
});
await check("ordered-photo download verifies identity/ownership and rejects traversal before Storage",async()=>{
  let signedIn=false,owned=false,badPath=false,queries=0,storage=0;
  const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222";
  const load=fixture({"lib/supabase/server":{createClient:async()=>({auth:{getClaims:async()=>({data:signedIn?{claims:{sub:owner}}:null,error:null})},from:()=>query({data:owned?{id,item_photos:[{storage_path:badPath?`${owner}/${id}/../../other/private.jpg`:`${owner}/${id}/photo.jpg`,sort_order:0}]}:null,error:null},calls=>{queries++;assert(calls.some(c=>c[0]==="eq"&&c[1]==="user_id"&&c[2]===owner));}),storage:{from:()=>({download:async()=>{storage++;return {data:new Blob(["TEST_ONLY_IMAGE"]),error:null};}})}})}});
  const {GET}=load("app/api/inventory/[id]/photos/route"),request={nextUrl:new URL(`http://localhost/api/inventory/${id}/photos`)};
  assert.equal((await GET(request,{params:Promise.resolve({id})})).status,401);assert.equal(queries,0);
  signedIn=true;assert.equal((await GET(request,{params:Promise.resolve({id})})).status,404);assert.equal(storage,0);
  owned=true;badPath=true;assert.equal((await GET(request,{params:Promise.resolve({id})})).status,400);assert.equal(storage,0);
  badPath=false;const response=await GET(request,{params:Promise.resolve({id})});assert.equal(response.status,200);assert.equal(response.headers.get("content-type"),"application/zip");assert.equal(response.headers.get("cache-control"),"private, no-store");assert.equal(storage,1);assert.equal(networkCalls,0);
});
await check("manual publication/removal uses owner-scoped ordinary clients without provider configuration",async()=>{
  process.env={};let rpcCalls=0;
  const listingId="33333333-3333-4333-8333-333333333333";
  const db={auth:{getClaims:async()=>({data:{claims:{sub:"owner"}},error:null})},from:()=>query({data:{id:listingId,marketplace:"ebay"},error:null},calls=>{assert(calls.some(c=>c[0]==="eq"&&c[1]==="inventory_items.user_id"&&c[2]==="owner"));}),rpc:async(name,args)=>{rpcCalls++;assert(["record_manual_listing","confirm_manual_removal"].includes(name));assert.equal(args.p_listing,listingId);return {data:{id:listingId},error:null};}};
  const load=fixture({"lib/supabase/server":{createClient:async()=>db},"lib/auth/server":{getIdentity:async()=>({id:"owner"})},"lib/connectors/server/database":{marketplaceDatabase:()=>{throw new Error("Manual workflows must never use privileged database access");}},"next/headers":{cookies:()=>{throw new Error("Unexpected cookie write");}},"next/cache":{revalidatePath:()=>{}}});
  const {POST}=load("app/api/marketplaces/route");
  for(const action of ["manualListed","manualRemoved"]){const request=new Request("http://localhost/api/marketplaces",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify({action,listingId,url:"https://www.ebay.com/itm/test-only",confirmed:true})});request.nextUrl=new URL(request.url);assert.equal((await POST(request)).status,200);}
  assert.equal(rpcCalls,2);assert.equal(networkCalls,0);
});
await check("per-listing removal retries stay independently owner- and listing-scoped",async()=>{
  let queries=0;const listingId="33333333-3333-4333-8333-333333333333";
  const load=fixture({"lib/auth/server":{getIdentity:async()=>({id:"owner"})},"lib/connectors/server/database":{marketplaceDatabase:()=>({from:()=>query({data:[],error:null},calls=>{queries++;assert(calls.some(c=>c[0]==="eq"&&c[1]==="inventory_items.user_id"&&c[2]==="owner"));assert(calls.some(c=>c[0]==="eq"&&c[1]==="id"&&c[2]===listingId));})})}});
  const actor=await load("lib/connectors/server/authorization").authorizeMarketplaceUser();
  assert.deepEqual(await load("lib/connectors/server/operations").drainDelisting(actor,undefined,listingId),[]);assert.equal(queries,1);assert.equal(networkCalls,0);
});
await check("assisted exports verify every owned item, deny anonymous/foreign selections and never write",async()=>{
  let signedIn=false,foreign=false,queries=0,downloads=0,oversized=false;
  const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222";
  const record={id,user_id:owner,title:"Test jacket",description:"Blue denim",brand:"Unbranded",size:"M",color:"Blue",material:"Cotton",sku:"JACKET-1",quantity:1,default_price:80,original_retail_price:100,purchase_cost:999,status:"draft",sold_at:null,deletion_pending:false,selected_marketplaces:["ebay"],item_photos:[{storage_path:`${owner}/${id}/test.jpg`,sort_order:0}],marketplace_listings:[{marketplace:"ebay",title_override:"Override title",description_override:"Override description",price_override:75,status:"ready",connection_id:null,external_listing_id:null,external_state:null,manual_published_at:null,manual_removed_at:null,delisting_status:"none"}]};
  const db={auth:{getClaims:async()=>({data:signedIn?{claims:{sub:owner}}:null,error:null})},from:table=>{assert.equal(table,"inventory_items");return query({data:foreign?[]:[record],error:null},calls=>{queries++;assert(calls.some(c=>c[0]==="eq"&&c[1]==="user_id"&&c[2]===owner));assert(calls.some(c=>c[0]==="in"&&c[1]==="id"&&c[2][0]===id));assert(!calls.some(c=>["insert","update","delete","upsert"].includes(c[0])));});},storage:{from:()=>({download:async()=>{downloads++;return {data:oversized?{size:51*1024*1024,arrayBuffer:async()=>{throw new Error("Oversized photos must not be buffered");}}:new Blob(["TEST_ONLY_PHOTO"]),error:null};}})}};
  const load=fixture({"lib/supabase/server":{createClient:async()=>db},"lib/connectors/server/database":{marketplaceDatabase:()=>{throw new Error("Exports must never use a privileged client");}}});
  const {POST}=load("app/api/inventory/export/route");
  const template="Action,Custom label (SKU),Category ID,Title,Description,Start price\r\n";
  const setup={provider:"ebay",template,headerRow:0,mappings:load("lib/assisted/exports").suggestMappings("ebay",template.trim().split(",")),values:{[id]:{"2":"57988"}},mode:"draft",eligible:true,reviewed:true,liveAcknowledged:false};
  async function request(output="csv",origin="http://localhost",ids=[id]){const r=new Request("http://localhost/api/inventory/export",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({ids,setup,output})});r.nextUrl=new URL(r.url);return POST(r);}
  assert.equal((await request()).status,401);assert.equal(queries,0);
  signedIn=true;assert.equal((await request("csv","https://foreign.example")).status,403);assert.equal(queries,0);
  foreign=true;assert.equal((await request()).status,404);assert.equal(downloads,0);
  foreign=false;assert.equal((await request("csv","http://localhost",[id,id])).status,400);
  assert.equal((await request("csv","http://localhost",[id,"33333333-3333-4333-8333-333333333333"])).status,404);assert.equal(downloads,0);
  const before=JSON.stringify(record),response=await request();assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");assert.equal(response.headers.get("x-content-type-options"),"nosniff");
  const csv=await response.text();assert(csv.includes("Override title")&&csv.includes("Override description")&&csv.includes("75.00"));assert(!csv.includes("999")&&!csv.includes("storage_path")&&!csv.includes(owner));assert.equal(downloads,0);assert.equal(JSON.stringify(record),before);
  record.item_photos[0].storage_path=`${owner}/${id}/../../other/private.jpg`;assert.equal((await request("photos")).status,400);assert.equal(downloads,0);
  record.item_photos[0].storage_path=`${owner}/${id}/test.jpg`;
  const photoResponse=await request("photos");assert.equal(photoResponse.status,200);assert.equal(photoResponse.headers.get("content-type"),"application/zip");assert.equal(downloads,1);
  oversized=true;assert.equal((await request("photos")).status,413);assert.equal(downloads,2);oversized=false;
  record.status="sold";assert.equal((await request()).status,422);assert.equal(downloads,2);
  assert.equal(networkCalls,0);
});
await check("signup and recovery fail closed until configured independently of marketplace access", async () => {
  const release = fixture()("lib/release");
  process.env.RACKRELAY_ENABLE_REGISTRATION = "1";
  delete process.env.NEXT_PUBLIC_SITE_URL;
  assert.equal(release.registrationEnabled(), false);
  process.env.NEXT_PUBLIC_SITE_URL = "https://rackrelay.example.test";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "TEST_SITE_KEY";
  delete process.env.RACKRELAY_PRIVACY_EMAIL;
  assert.equal(release.recoveryEnabled(), true);
  assert.equal(release.registrationEnabled(), false);
  process.env.RACKRELAY_PRIVATE_REQUESTS = "1";
  assert.equal(release.registrationEnabled(), true);
  delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  assert.equal(release.registrationEnabled(), false);
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "TEST_SITE_KEY";
  delete process.env.RACKRELAY_PRIVATE_REQUESTS;
  process.env.RACKRELAY_PRIVACY_EMAIL = "privacy@example.test";
  delete process.env.RACKRELAY_APPROVED_PROVIDERS;
  assert.equal(release.registrationEnabled(), true);
  process.env.RACKRELAY_PORTFOLIO_ONLY = "1";
  assert.equal(release.registrationEnabled(), false);
  assert.equal(release.recoveryEnabled(), false);
  delete process.env.RACKRELAY_PORTFOLIO_ONLY;
  process.env.NEXT_PUBLIC_SITE_URL = "http://rackrelay.example.test";
  assert.equal(release.registrationEnabled(), false);
});

await check("registration and resend require verification and never accept an instant session", async () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://rackrelay.example.test";
  process.env.RACKRELAY_ENABLE_REGISTRATION = "1";
  process.env.RACKRELAY_PRIVATE_REQUESTS = "1";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "TEST_SITE_KEY";
  delete process.env.RACKRELAY_PRIVACY_EMAIL;
  let instant = false;
  const calls = [];
  const client = { auth: {
    signUp: async ({options}) => {
      calls.push(["create", options.captchaToken, options.emailRedirectTo]);
      return { data: {session: instant ? {} : null}, error: null };
    },
    signOut: async ({scope}) => calls.push(["logout",scope]),
    resend: async ({type, options}) => {
      calls.push([type, options.captchaToken, options.emailRedirectTo]);
      return { error: null };
    },
  }};
  const load = fixture({
    "next/navigation": {},
    "lib/supabase/server": {createClient: async () => client},
    "@supabase/supabase-js": {},
  });
  const { signUp } = load("app/auth/actions");
  const form = new FormData();
  form.set("email", "test@example.test");
  form.set("password", "fixture-password");
  assert.ok((await signUp({}, form)).error);
  form.set("captchaToken", "challenge");
  process.env.RACKRELAY_ENABLE_REGISTRATION = "0";
  assert.ok((await signUp({}, form)).error);
  assert.deepEqual(calls, []);
  process.env.RACKRELAY_ENABLE_REGISTRATION = "1";
  assert.ok((await signUp({}, form)).message);
  instant = true;
  assert.ok((await signUp({}, form)).error);
  form.delete("password");
  form.set("intent", "resend");
  assert.ok((await signUp({}, form)).message);
  form.delete("captchaToken");
  assert.ok((await signUp({}, form)).error);
  const destination = "https://rackrelay.example.test/auth/callback?next=/onboarding";
  assert.deepEqual(calls, [["create","challenge",destination],["create","challenge",destination],["logout","local"],["signup","challenge",destination]]);
});

await check("confirmation accepts only an eight-digit signup proof when registration is open", async () => {
  let accepted = false;
  const calls = [];
  const load = fixture({
    "next/navigation": {redirect: path => {throw new Error(path);}},
    "lib/supabase/server": {createClient: async () => ({auth: {
      verifyOtp: async input => {
        calls.push(input);
        return accepted ? {data:{user:{id:"seller"},session:{}}} : {data:{},error:{}};
      },
    }})},
    "@supabase/supabase-js": {},
  });
  const {confirmSignup} = load("app/auth/actions");
  const form = new FormData();
  form.set("email", "owner@example.test");
  form.set("type", "recovery");
  form.set("code", "123456");
  assert.ok((await confirmSignup({}, form)).error);
  form.set("code","01234567");
  process.env.RACKRELAY_ENABLE_REGISTRATION = "0";
  assert.ok((await confirmSignup({}, form)).error);
  assert.deepEqual(calls,[]);
  process.env.RACKRELAY_ENABLE_REGISTRATION = "1";
  assert.ok((await confirmSignup({}, form)).error);
  assert.deepEqual(calls,[{email:"owner@example.test",type:"signup",token:"01234567"}]);
  accepted = true;
  await assert.rejects(confirmSignup({},form),/onboarding/);
});

await check("password recovery requires verified recovery identity before updating any account", async () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://rackrelay.example.test";
  let verified = false;
  const calls = [];
  const client = { auth: {
    verifyOtp: async (input) => {
      calls.push(input.type);
      return verified ? { data: { session: {}, user: { id: "fixture-owner" } }, error: null } : { data: {}, error: {} };
    },
    updateUser: async () => { calls.push("updated"); return { error: null }; },
    signOut: async ({ scope }) => calls.push(scope),
  } };
  const load = fixture({
    "next/navigation": { redirect: path => { throw new Error(path); } },
    "lib/supabase/server": { createClient: () => { throw new Error("Recovery may not use browser cookies."); } },
    "@supabase/supabase-js": { createClient: (_url, _key, options) => {
      assert.equal(options.auth.persistSession, false);
      return client;
    } },
  });
  const { resetPassword } = load("app/auth/actions");
  const form = new FormData();
  form.set("password", "fixture-password");
  form.set("repeatPassword", "fixture-password");
  form.set("tokenHash", "synthetic_recovery_token");
  assert.match((await resetPassword({}, form)).error, /invalid or expired/);
  assert.deepEqual(calls, ["recovery"]);
  verified = true;
  await assert.rejects(resetPassword({}, form), /sign-in\?password=updated/);
  assert.deepEqual(calls, ["recovery", "recovery", "updated", "global"]);
  calls.length = 0;
  form.delete("tokenHash");
  form.set("email","test@example.test");
  form.set("code","123");
  assert.ok((await resetPassword({},form)).error);
  assert.deepEqual(calls,[]);
  form.set("type","signup");
  form.set("code","01234567");
  await assert.rejects(resetPassword({},form),/sign-in\?password=updated/);
  assert.deepEqual(calls,["recovery","updated","global"]);
});

console.log(`${checks} server security scenarios passed; zero live network requests.`);
