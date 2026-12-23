// Optional signed-out HTTP checks against an already-running local app only.
// No credentials, test accounts, database writes, or provider operations.
import assert from "node:assert/strict";
const origin=new URL(process.argv[2]||"http://localhost:3000");
if(origin.protocol!=="http:"||!["localhost","127.0.0.1","[::1]"].includes(origin.hostname))throw new Error("Use a local HTTP application origin only.");
for(const path of ["/","/local","/privacy","/terms","/robots.txt","/demo","/demo/inventory","/demo/create-listing","/demo/marketplaces","/demo/sales","/sign-in","/sign-up"]) {
  const response=await fetch(new URL(path,origin),{redirect:"manual"});if(path.startsWith("/demo") && process.env.RACKRELAY_PORTFOLIO_ONLY!=="1"){
    assert.equal(response.status,307); assert.equal(new URL(response.headers.get("location"),origin).pathname,"/"); continue;
  }
  assert.equal(response.status,200,`${path} should be public`);
  if(path.startsWith("/demo")||["/","/local","/privacy","/terms","/robots.txt"].includes(path))assert.equal(response.headers.get("set-cookie"),null,"public/demo routes must not create or refresh Supabase sessions");
}
for(const path of ["/dashboard","/inventory","/inventory/export","/inventory/import","/create-listing","/listings/removals","/marketplaces","/sales","/settings","/settings/privacy","/onboarding"]){const r=await fetch(new URL(path,origin),{redirect:"manual"});assert([303,307,308].includes(r.status),`${path} must require sign-in`);assert(new URL(r.headers.get("location"),origin).pathname==="/sign-in");}
for(const path of ["/api/inventory","/api/inventory/export","/api/marketplaces"]){const r=await fetch(new URL(path,origin),{method:"POST",headers:{Origin:origin.origin,"Content-Type":"application/json"},body:JSON.stringify({action:"sync"})});assert.equal(r.status,401,"anonymous requests must fail before privileged operations");}
const photos=await fetch(new URL("/api/inventory/11111111-1111-4111-8111-111111111111/photos",origin));assert.equal(photos.status,401);
if (process.env.RACKRELAY_PORTFOLIO_ONLY === "1") {
  const html = await fetch(new URL("/", origin));
  assert.match(html.headers.get("content-security-policy"), /'nonce-[^']+'/);
  assert.equal(html.headers.get("x-content-type-options"), "nosniff");
  assert.equal(html.headers.get("x-frame-options"), "DENY");
  const privateAccess = await fetch(new URL("/sign-in", origin));
  assert.match(await privateAccess.text(), /Account access is currently unavailable/);
  assert.equal(privateAccess.headers.get("x-robots-tag"), "noindex, nofollow");
  const webhook = await fetch(new URL("/api/marketplaces/webhooks/ebay/11111111-1111-4111-8111-111111111111", origin));
  assert.equal(webhook.status, 401);
}
console.log("Public/demo routes, protected workspace redirects and anonymous API/photo-download denial passed.");
