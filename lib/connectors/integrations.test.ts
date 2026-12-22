import test from "node:test";
import assert from "node:assert/strict";
import { createHmac,generateKeyPairSync,sign } from "node:crypto";
import { digest,encryptToken,decryptToken,pkce,validOAuthState,verifyWebhook,vintedSignature,verifyEtsyWebhook,verifyEbayWebhook,ownedPhotoPath } from "./security";
import { ebayPayload,etsyPayload,depopPayload,vintedPayload,metaPayload,validateProvider } from "./transformers";
import { independently,matchSale,validateNormalizedSale } from "./orchestration";
import { ebayAdapter } from "./providers/ebay";
import { etsyAdapter } from "./providers/etsy";
import { depopAdapter } from "./providers/depop";
import { vintedAdapter } from "./providers/vinted";
import { metaAdapter } from "./providers/meta";
import { normalized,ProviderFailure,type EffectiveProduct,type ProviderConnection,type HttpTransport } from "./contracts";
import { providerRequest } from "./http";
import { ebaySales,etsySales,depopSales } from "./orders";

const key="12".repeat(32);
function product():EffectiveProduct {return {item:{id:"item",user_id:"owner",status:"draft",sold_at:null,deletion_pending:false,quantity:1,brand:"Levi's",condition:"good",condition_notes:null},listing:{id:"12345678-1234-4234-8234-123456789012",item_id:"item",marketplace:"ebay",status:"ready",external_listing_id:null,external_listing_url:null,provider_references:{},connection_id:null,published_at:null},title:"Vintage denim jacket",description:"A vintage indigo denim jacket with light wear.",price:85,currency:"USD",photos:[{url:"https://images.example.test/front.jpg",blob:new Blob(["test-photo"],{type:"image/jpeg"})}],config:{categoryId:"57988",condition:"USED_GOOD",aspects:'{"Brand":["Levis"],"Size":["M"]}'}};}
function connection():ProviderConnection {return {id:"connection",ownerId:"owner",provider:"ebay",environment:"sandbox",accessToken:"TEST_ONLY_ACCESS",metadata:{merchantLocationKey:"warehouse",fulfillmentPolicyId:"fulfill",paymentPolicyId:"payment",returnPolicyId:"return"}};}
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status});

test("privileged photo paths reject traversal, encoded paths and URL metacharacters",()=>{
  assert(ownedPhotoPath("owner/item/photo-123.jpg","owner","item"));
  for(const path of ["other/item/photo.jpg","owner/other/photo.jpg","owner/item/../../other/photo.jpg","owner/item/%2e%2e%2fother.jpg","owner/item/photo.jpg?token=x","owner/item/photo.jpg#fragment","owner/item/subdir/photo.jpg","owner/item/..","owner/item/\\other.jpg","owner/item/photo.jpg\n"])
    assert(!ownedPhotoPath(path,"owner","item"),path);
});

test("AES-GCM is randomized and rejects tampering, wrong keys and wrong tenant binding",()=>{
  const a=encryptToken("TOKEN_TEST_ONLY",key,"owner:ebay:access"),b=encryptToken("TOKEN_TEST_ONLY",key,"owner:ebay:access");assert.notEqual(a,b);assert(!a.includes("TOKEN_TEST_ONLY"));assert.equal(decryptToken(a,key,"owner:ebay:access"),"TOKEN_TEST_ONLY");
  assert.throws(()=>decryptToken(a,"34".repeat(32),"owner:ebay:access"));assert.throws(()=>decryptToken(a,key,"other-owner:ebay:access"));const parts=a.split(".");parts[3]="AAAA";assert.throws(()=>decryptToken(parts.join("."),key,"owner:ebay:access"));assert.throws(()=>encryptToken("token","short","ctx"));
});
test("PKCE uses S256 and OAuth state is owner-bound and expires",()=>{
  const proof=pkce();assert(proof.verifier.length>=43&&proof.verifier.length<=128);assert.equal(proof.challenge,Buffer.from(digest(proof.verifier),"hex").toString("base64url"));assert.notEqual(proof.verifier,pkce().verifier);
  const state={expected:digest("random-state"),received:"random-state",owner:"owner",signedInOwner:"owner",expiresAt:new Date(Date.now()+60000).toISOString()};assert(validOAuthState(state));assert(!validOAuthState({...state,received:"attacker"}));assert(!validOAuthState({...state,signedInOwner:"other"}));assert(!validOAuthState({...state,expiresAt:"2000-01-01"}));
});
test("eBay transformer isolates override values and validates quantity, account setup and title",()=>{
  const p=product(),c=connection();assert.equal(validateProvider("ebay",p,c).state,"Ready");const payload=ebayPayload(p,c);assert.equal(payload.offer.pricingSummary.price.value,"85.00");assert.equal(payload.inventory.product.title,p.title);assert(!("purchase_cost" in payload.inventory));assert.equal(payload.sku,`cl-${p.listing.id}`);
  assert.equal(validateProvider("ebay",{...p,title:"x".repeat(81)},c).state,"Invalid values");assert.equal(validateProvider("ebay",p,{metadata:{}}).state,"Account setup required");assert.equal(validateProvider("ebay",{...p,item:{...p.item,quantity:2}},c).state,"Invalid values");
});
function etsyProduct(){const p=product();p.config={eligibility:"Vintage (20+ years)",eligibilityConfirmed:"yes",who_made:"someone_else",when_made:"1990s",manufactureYear:"1995",taxonomy_id:"1",shipping_profile_id:"2",readiness_state_id:"3",return_policy_id:"4"};return p;}
test("Etsy eligibility must be explicit and never turns modern resale into vintage/handmade",()=>{
  const p=etsyProduct(),c={...connection(),metadata:{shopId:"shop",currency:"USD"}};assert.equal(validateProvider("etsy",p,c).state,"Ready");const payload=etsyPayload(p);assert.equal(payload.who_made,"someone_else");assert.equal(payload.is_supply,false);assert.equal(payload.quantity,1);
  assert.equal(validateProvider("etsy",{...p,config:{...p.config,manufactureYear:String(new Date().getUTCFullYear())}},c).state,"Invalid values");assert.notEqual(validateProvider("etsy",{...p,config:{...p.config,eligibilityConfirmed:""}},c).state,"Ready");assert.equal(validateProvider("etsy",{...p,config:{...p.config,eligibility:"Handmade"}},c).state,"Invalid values");
});
function depopProduct(){return {...product(),config:{country_code:"US",state:"NY",department:"menswear",product_type:"jackets",attributes:'{"material":["denim"]}',depop_shipping:'{"address_id":123,"shipping_provider_id":"USPS","parcel_size_id":"SMALL","payer":"buyer"}'}};}
test("Depop transformer follows the official SKU product schema and shipping gate",()=>{
  const p=depopProduct();assert.equal(validateProvider("depop",p,connection()).state,"Ready");const payload=depopPayload(p);assert.equal(payload.price_amount,"85.00");assert.equal(payload.condition,"used_good");assert.deepEqual(payload.pictures,[{url:p.photos[0].url}]);assert(!("title" in payload));assert.equal(validateProvider("depop",{...p,photos:Array.from({length:9},()=>p.photos[0])},connection()).state,"Invalid values");
  assert.notEqual(validateProvider("depop",{...p,config:{...p.config,depop_shipping:"",national_shipping_cost:"4"}},connection()).state,"Ready");
});
function vintedProduct(){return {...product(),config:{currency:"EUR",providerPrice:"79.00",catalog_id:"1",package_size_id:"2",item_attributes:'[{"item_attribute_id":"condition","item_attribute_option_ids":["good"]}]'}};}
test("Vinted requires explicit EUR/GBP price and maps ontology attributes without converting USD",()=>{
  const p=vintedProduct();assert.equal(validateProvider("vinted",p,connection()).state,"Ready");const payload=vintedPayload(p);assert.equal(payload.currency,"EUR");assert.equal(payload.price,79);assert.equal(payload.item_reference,p.listing.id);assert.notEqual(validateProvider("vinted",{...p,config:{...p.config,providerPrice:""}},connection()).state,"Ready");assert.notEqual(validateProvider("vinted",{...p,config:{...p.config,currency:"USD"}},connection()).state,"Ready");
});
test("Vinted signing includes method, exact query/body and access key; webhook signatures reject replay",()=>{
  const body='{"items":[]}',t=Math.floor(Date.now()/1000),expected=createHmac("sha256","signing").update(`${t}.POST./api/v1/items?x=1.access.${body}`).digest("hex");assert.equal(vintedSignature("post","/api/v1/items?x=1",body,"access","signing",t),`t=${t},v1=${expected}`);
  const signature=createHmac("sha256","hook-secret").update(`${t}.${body}`).digest("hex");assert(verifyWebhook(body,String(t),signature,"hook-secret"));assert(!verifyWebhook(body+" ",String(t),signature,"hook-secret"));assert(!verifyWebhook(body,String(t-1000),signature,"hook-secret"));assert(!verifyWebhook(body,String(t),signature,"wrong"));
});
test("Meta transformer uses only partner item fields and requires public product/media URLs",()=>{
  const p={...product(),config:{link:"https://store.example.test/item",image_link:"https://store.example.test/front.png",partner_item_country:"FR"}},c={...connection(),metadata:{catalogId:"catalog",sellerId:"seller",partnerApproved:"yes",sellerReady:"yes"}};assert.equal(validateProvider("facebook_marketplace",p,c).state,"Ready");const payload=metaPayload(p,c);assert.equal(payload.partner_seller_id,"seller");assert.equal(payload.price,"85.00 USD");assert.equal(payload.condition,"used_good");assert(!("master" in payload));assert.notEqual(validateProvider("facebook_marketplace",{...p,config:{...p.config,link:"javascript:alert(1)"}},c).state,"Ready");
});
test("provider failures are independent and never manufacture a successful value",async()=>{
  const results=await independently(["ebay","etsy","depop"],async p=>{if(p==="etsy")throw new ProviderFailure("validation","Shop setup required");return {provider:p,state:p==="ebay"?"live":"access required"};});assert.equal(results[0].result.value?.state,"live");assert.equal(results[1].result.ok,false);assert.equal(results[1].result.value,undefined);assert.equal(results[2].result.ok,true);
});
test("sale matching uses one connection-scoped external identity, never product title",()=>{
  const sale={eventId:"order:line",externalId:"external",amount:12.34,currency:"USD",soldAt:new Date().toISOString(),quantity:1};const listings=[{external_listing_id:"external",provider_references:{sku:"sku"}}];assert.equal(matchSale(sale,listings),listings[0]);assert.equal(matchSale(sale,[...listings,...listings]),undefined);assert(validateNormalizedSale(sale));assert(!validateNormalizedSale({...sale,quantity:2}));assert(!validateNormalizedSale({...sale,amount:NaN}));assert(!validateNormalizedSale({...sale,currency:"bad-currency"}));
});
test("order normalizers exclude unpaid/canceled sales and retain provider money/currency",()=>{
  const ebay={orderId:"order",creationDate:"2026-01-01T00:00:00Z",orderPaymentStatus:"PAID",lineItems:[{lineItemId:"line",legacyItemId:"listing",quantity:1,lineItemCost:{value:"85.00",currency:"USD"}}]};assert.equal(ebaySales([ebay])[0].amount,85);assert.equal(ebaySales([{...ebay,orderPaymentStatus:"PENDING"}]).length,0);
  const receipt={receipt_id:123,is_paid:true,created_timestamp:1767225600,transactions:[{transaction_id:456,listing_id:789,quantity:1,price:{amount:7900,divisor:100,currency_code:"EUR"}}]};assert.equal(etsySales([receipt])[0].amount,79);assert.equal(etsySales([receipt])[0].currency,"EUR");assert.equal(etsySales([{...receipt,is_paid:false}]).length,0);
  assert.equal(depopSales([{status:"REFUNDED"}]).length,0);
});
test("Etsy webhook signature covers delivery ID, timestamp and exact raw body",()=>{
  const raw='{"event_type":"order.paid"}',timestamp=String(Math.floor(Date.now()/1000)),secret=Buffer.from("test-only-webhook-secret").toString("base64"),event="delivery-id";const signature=createHmac("sha256",Buffer.from(secret,"base64")).update(`${event}.${timestamp}.${raw}`).digest("base64");const headers=new Headers({"webhook-id":event,"webhook-timestamp":timestamp,"webhook-signature":`v1,${signature}`});assert(verifyEtsyWebhook(raw,headers,`whsec_${secret}`));assert(!verifyEtsyWebhook(raw+" ",headers,`whsec_${secret}`));headers.set("webhook-id","different");assert(!verifyEtsyWebhook(raw,headers,`whsec_${secret}`));
});
test("eBay notification verification trusts the official key's algorithm and rejects tampering",()=>{
  const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"}),body='{"notification":{"notificationId":"event"}}',signature=sign("sha256",Buffer.from(body),privateKey).toString("base64"),header=Buffer.from(JSON.stringify({kid:"test-key",signature,alg:"ecdsa",digest:"SHA256"})).toString("base64");const key={key:publicKey.export({format:"pem",type:"spki"}).toString(),algorithm:"ECDSA",digest:"SHA256"};assert(verifyEbayWebhook(body,header,key));assert(!verifyEbayWebhook(body+" ",header,key));assert(!verifyEbayWebhook(body,header,{...key,algorithm:"RSA"}));
});
test("HTTP layer rejects redirects and does not leak sensitive error response fields",async()=>{
  const result=await normalized(()=>providerRequest(async(_url,init)=>{assert.equal(init?.redirect,"error");return response({access_token:"DO_NOT_EXPOSE",error_description:"SECRET_CODE"},401);},"https://api.etsy.com/test"));assert(!JSON.stringify(result).includes("DO_NOT_EXPOSE"));assert(!JSON.stringify(result).includes("SECRET_CODE"));assert.equal(result.error?.code,"authentication_required");
  const echoed=await normalized(()=>providerRequest(async()=>response({errors:[{errorId:"TEST_ONLY_ECHOED_CREDENTIAL"}]},400),"https://api.etsy.com/test"));
  assert(!JSON.stringify(echoed).includes("TEST_ONLY_ECHOED_CREDENTIAL"));assert.equal(echoed.error?.code,"provider_http_400");
});
test("eBay publishes through inventory, checkpointed offer, publish, and confirmed status",async()=>{
  const paths:string[]=[],saved:Record<string,string>[]=[];
  const http:HttpTransport=async(url,init)=>{paths.push(`${init?.method} ${new URL(url).pathname}`);if(url.includes("/offer?"))return response({offers:[]});if(url.endsWith("/offer")&&init?.method==="POST")return response({offerId:"offer"});if(url.endsWith("/offer/offer"))return response({status:paths.some(p=>p.endsWith("/publish"))?"PUBLISHED":"UNPUBLISHED",listing:{listingId:"live-id",listingStatus:"ACTIVE"}});return response({});};
  const result=await ebayAdapter(http).publish(product(),connection(),async refs=>{saved.push(refs);});assert.equal(result.state,"live");assert.equal(result.externalId,"live-id");assert(saved.some(r=>r.offerId==="offer"));assert(paths.some(p=>p.endsWith("/publish")));assert(result.url?.includes("sandbox.ebay.com"));
});
test("Etsy checkpoints draft identity before images or activation and confirms active state",async()=>{
  let checkpoint=false,activated=false;const calls:string[]=[];
  const http:HttpTransport=async(url,init)=>{calls.push(url);if(url.endsWith("/listings")&&init?.method==="POST")return response({listing_id:123});if(url.endsWith("/images")&&init?.method==="GET")return response({results:[]});if(init?.body instanceof FormData)assert(checkpoint);if(init?.body instanceof URLSearchParams&&init.body.get("state")==="active"){assert(checkpoint);activated=true;}if(url.endsWith("/listings/123")&&init?.method==="GET")return response({state:activated?"active":"draft",listing_id:123});return response({});};
  const result=await etsyAdapter("TEST_KEY:TEST_SECRET",http).publish(etsyProduct(),{...connection(),provider:"etsy",metadata:{shopId:"shop",currency:"USD"}},async()=>{checkpoint=true;});assert.equal(result.state,"live");assert(activated);assert(calls.some(p=>p.endsWith("/inventory")));
});
test("Etsy publish retry reuses a checkpointed draft without creating another listing",async()=>{
  let creates=0;
  const http:HttpTransport=async(url,init)=>{
    if(url.endsWith("/listings")&&init?.method==="POST")creates++;
    if(url.endsWith("/images")&&init?.method==="GET")return response({results:[]});
    if(url.endsWith("/listings/existing-draft")&&init?.method==="GET")return response({state:"active",quantity:1});
    return response({});
  };
  const p=etsyProduct();p.listing={...p.listing,external_listing_id:"existing-draft",provider_references:{listingId:"existing-draft"}};
  const c={...connection(),provider:"etsy" as const,metadata:{shopId:"shop",currency:"USD"}};
  for(let retry=0;retry<2;retry++)assert.equal((await etsyAdapter("TEST_ONLY",http).publish(p,c,async()=>{})).externalId,"existing-draft");
  assert.equal(creates,0);
});
test("Depop sends documented SKU path and normalizes a confirmed create",async()=>{
  const http:HttpTransport=async(url,init)=>{assert(url.startsWith("https://partnerapi.depop.com/api/v1/products/by-sku/"));assert.equal(init?.method,"PUT");const data=JSON.parse(String(init?.body));assert.equal(data.price_amount,"85.00");return response({product_id:123,slug:"vintage-jacket"});};
  const result=await depopAdapter(http).publish(depopProduct(),{...connection(),provider:"depop",environment:"production"},async()=>{});assert.equal(result.state,"live");assert.equal(result.externalId,"123");
});
test("provider-reported sold/out-of-stock listings are never blindly restocked by updates",async()=>{
  const p={...product(),listing:{...product().listing,external_listing_id:"existing",provider_references:{offerId:"offer"}}};let writes=0;
  const ebayHttp:HttpTransport=async(_url,init)=>{if(init?.method!=="GET")writes++;return response({status:"PUBLISHED",listing:{listingId:"existing",listingStatus:"ENDED",soldQuantity:1}});};
  await assert.rejects(ebayAdapter(ebayHttp).update!(p,connection()),/not confirmed active/);assert.equal(writes,0);
  const etsyHttp:HttpTransport=async(_url,init)=>{if(init?.method!=="GET")writes++;return response({state:"sold_out",quantity:0});};
  await assert.rejects(etsyAdapter("TEST_KEY:TEST_SECRET",etsyHttp).update!({...etsyProduct(),listing:p.listing},{...connection(),metadata:{shopId:"shop",currency:"USD"}}),/sold out/);assert.equal(writes,0);
});
test("Vinted acknowledgements stay pending and missing signing credentials make zero HTTP requests",async()=>{
  let count=0;const p=vintedProduct(),http:HttpTransport=async()=>{count++;return response({items:[{item_id:"vinted-id",item_reference:p.listing.id}]},202);};
  await assert.rejects(vintedAdapter(http).publish(p,{...connection(),provider:"vinted"},async()=>{}),/Restricted access/);assert.equal(count,0);
  const result=await vintedAdapter(http).publish(p,{...connection(),provider:"vinted",signingKey:"TEST_ONLY"},async()=>{});assert.equal(result.state,"publishing");assert.equal(count,1);
  await assert.rejects(vintedAdapter(async()=>response({items:[{item_id:"vinted-id",accepted:false}]})).update!({...p,listing:{...p.listing,external_listing_id:"vinted-id"}},{...connection(),provider:"vinted",signingKey:"TEST_ONLY"}),/did not accept/);
});
test("Meta batch acknowledgement is not external Live and deletion needs a finished confirmation",async()=>{
  const p={...product(),config:{link:"https://store.example.test/item",image_link:"https://store.example.test/front.png",partner_item_country:"FR"}},c={...connection(),provider:"facebook_marketplace" as const,metadata:{catalogId:"catalog",sellerId:"seller",partnerApproved:"yes",sellerReady:"yes"}},http:HttpTransport=async(url)=>url.includes("check_batch")?response({data:[{status:"finished",errors_total_count:0}]}):response({handles:["handle"]});
  const a=metaAdapter("v20.0",http),published=await a.publish(p,c,async()=>{});assert.equal(published.state,"publishing");const removed=await a.status!({...p,listing:{...p.listing,provider_references:{handle:"handle",batchAction:"DELETE"}}},c);assert.equal(removed.state,"delisted");
});
