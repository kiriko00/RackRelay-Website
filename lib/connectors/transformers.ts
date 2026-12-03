import type { EffectiveProduct, Provider, ProviderConnection, ProviderValidation } from "./contracts";
import { ProviderFailure, record } from "./contracts";

function parse(value:string|undefined):unknown { try { return value ? JSON.parse(value) : undefined; } catch { return undefined; } }
function numberId(value:string|undefined) { return Boolean(value && /^\d+$/.test(value) && Number(value)>0 && Number.isSafeInteger(Number(value))); }
export function objectArrays(value:string|undefined) {
  const result=record(parse(value));
  return Object.values(result).every(v=>Array.isArray(v)&&v.every(x=>typeof x==="string")) ? result as Record<string,string[]> : null;
}
function https(value:string|undefined) { try { const url=new URL(value||""); return url.protocol==="https:" && !url.username && !url.password; } catch { return false; } }
export function validateProvider(provider:Provider, p:EffectiveProduct, c?:Pick<ProviderConnection,"metadata">):ProviderValidation {
  const missing:string[]=[], invalid:string[]=[], setup:string[]=[];
  const s=p.config;
  if(!p.title.trim()) missing.push("Title");
  if(!p.description.trim()) missing.push("Description");
  if(!p.item.condition) missing.push("Item condition");
  if(!Number.isFinite(p.price)||p.price<=0) invalid.push("A positive price is required");
  if(p.item.quantity!==1) invalid.push("Only quantity-1 physical inventory is supported");
  if(!p.photos.length) missing.push("At least one photo");
  if(p.item.sold_at||p.item.status==="sold"||p.item.status==="archived"||p.item.deletion_pending) invalid.push("Sold, archived, or deleting inventory cannot be published or updated");
  const requireIds=(keys:string[])=>keys.forEach(k=>{if(!numberId(s[k])) missing.push(k);});
  if(provider==="ebay") {
    requireIds(["categoryId"]);
    if(p.title.length>80) invalid.push("eBay title must be at most 80 characters");
    if((p.item.condition_notes||"").length>1000) invalid.push("eBay condition notes must be at most 1000 characters");
    if(!["NEW","NEW_OTHER","NEW_WITH_DEFECTS","USED_EXCELLENT","USED_VERY_GOOD","USED_GOOD","USED_ACCEPTABLE","PRE_OWNED_GOOD","PRE_OWNED_FAIR"].includes(s.condition)) missing.push("eBay condition supported by the selected category");
    if(!s.aspects || !objectArrays(s.aspects)) missing.push("Valid category-specific aspects JSON");
    for(const k of ["merchantLocationKey","fulfillmentPolicyId","paymentPolicyId","returnPolicyId"]) if(!c?.metadata[k]) setup.push(k);
    if(p.currency!=="USD") invalid.push("This eBay milestone uses EBAY_US and USD only");
  } else if(provider==="etsy") {
    requireIds(["taxonomy_id","shipping_profile_id","readiness_state_id","return_policy_id"]);
    if(!c?.metadata.shopId) setup.push("An active Etsy shop");
    if(c?.metadata.currency && c.metadata.currency!==p.currency) invalid.push("Price currency must match the Etsy shop currency");
    if(p.title.length>140) invalid.push("Etsy title must be at most 140 characters");
    if(!["i_did","someone_else","collective"].includes(s.who_made)) missing.push("who_made");
    if(!s.when_made) missing.push("when_made");
    if(s.eligibilityConfirmed!=="yes") missing.push("Explicit confirmation of Etsy eligibility");
    if(s.eligibility==="Vintage (20+ years)") {
      if(!/^\d{4}$/.test(s.manufactureYear||"") || Number(s.manufactureYear)>new Date().getUTCFullYear()-20 || Number(s.manufactureYear)<1000) invalid.push("Vintage goods require a verified manufacture year at least 20 years ago");
      if(["made_to_order","2020_2026","2010_2019","2007_2009"].includes(s.when_made)) invalid.push("Etsy vintage manufacture period must also be at least 20 years old");
    } else if(s.eligibility==="Handmade") {
      if(s.who_made==="someone_else") invalid.push("Ordinary resale is not handmade; this flow does not implement production partners");
    } else if(s.eligibility!=="Craft supply") missing.push("Etsy eligibility: verified vintage, handmade, or craft supply");
  } else if(provider==="depop") {
    for(const k of ["country_code","department","product_type"]) if(!s[k]) missing.push(k);
    if(!p.item.brand) missing.push("Brand");
    if(p.description.length>1000 || (p.description.match(/#/g)||[]).length>5) invalid.push("Depop description: maximum 1000 characters and five hashtags");
    if(p.photos.length>8) invalid.push("Depop allows at most eight photos");
    if(p.price<1) invalid.push("Depop price must be at least 1");
    if(!s.attributes || !objectArrays(s.attributes)) missing.push("Depop taxonomy attributes JSON");
    const shipping=record(parse(s.depop_shipping));
    if(!s.depop_shipping && !s.national_shipping_cost) missing.push("Depop managed shipping or eligible manual shipping");
    if(s.depop_shipping && (!numberId(String(shipping.address_id||""))||!shipping.shipping_provider_id||!shipping.parcel_size_id||!["buyer","seller"].includes(String(shipping.payer)))) invalid.push("Incomplete Depop shipping configuration");
    if(s.national_shipping_cost && (s.manualShippingEligible!=="yes" || !/^\d+(\.\d{1,2})?$/.test(s.national_shipping_cost) || s.depop_shipping)) invalid.push("Manual shipping must be explicitly eligible and cannot be combined with Depop shipping");
  } else if(provider==="vinted") {
    requireIds(["catalog_id","package_size_id"]);
    if(!["EUR","GBP"].includes(s.currency)) missing.push("Explicit Vinted currency (EUR/GBP)");
    if(!/^\d+(\.\d{1,2})?$/.test(s.providerPrice||"") || Number(s.providerPrice)<1) missing.push("Explicit Vinted price; USD is never converted automatically");
    if(p.title.length<5||p.title.length>100||p.description.length<5||p.description.length>2000) invalid.push("Vinted title is 5–100 characters and description is 5–2000 characters");
    if(!p.item.brand) missing.push("Brand");
    const attributes=parse(s.item_attributes);
    if(!Array.isArray(attributes)||!attributes.some(v=>record(v).item_attribute_id==="condition"&&Array.isArray(record(v).item_attribute_option_ids)&&Boolean((record(v).item_attribute_option_ids as unknown[]).length))) missing.push("Ontology item attributes, including the condition attribute");
  } else {
    for(const k of ["catalogId","sellerId"]) if(!c?.metadata[k]) setup.push(k);
    if(!https(s.link)||!https(s.image_link)) missing.push("Public HTTPS product and JPEG/PNG image URLs");
    if(!s.partner_item_country) missing.push("Approved catalog country");
    if(p.title.length>200||p.description.length>9999) invalid.push("Meta title/description length exceeds partner API limits");
    if(c?.metadata.partnerApproved!=="yes") setup.push("Confirmed Marketplace partnership and catalog approval");
    if(c?.metadata.sellerReady!=="yes") setup.push("Completed partner seller upload (Check seller setup)");
  }
  if(invalid.length) return {state:"Invalid values",issues:[...invalid,...missing,...setup]};
  if(missing.length) return {state:"Missing required fields",issues:[...missing,...setup]};
  if(!c) return {state:"Authentication required",issues:["Connect or provision this marketplace first",...setup]};
  if(setup.length) return {state:"Account setup required",issues:setup};
  return {state:"Ready",issues:[]};
}
export function assertReady(provider:Provider,p:EffectiveProduct,c:ProviderConnection) {
  const result=validateProvider(provider,p,c);
  if(result.state!=="Ready") throw new ProviderFailure("validation",`${result.state}: ${result.issues.join("; ")}`);
}
export function ebayPayload(p:EffectiveProduct,c:ProviderConnection) {
  return { sku:`cl-${p.listing.id}`, inventory:{availability:{shipToLocationAvailability:{quantity:1}},condition:p.config.condition,conditionDescription:p.item.condition_notes||undefined,product:{title:p.title,description:p.description,aspects:objectArrays(p.config.aspects)||{},imageUrls:p.photos.map(x=>x.url)}},
    offer:{sku:`cl-${p.listing.id}`,marketplaceId:"EBAY_US",format:"FIXED_PRICE",availableQuantity:1,categoryId:p.config.categoryId,listingDescription:p.description,listingDuration:"GTC",merchantLocationKey:c.metadata.merchantLocationKey,listingPolicies:{fulfillmentPolicyId:c.metadata.fulfillmentPolicyId,paymentPolicyId:c.metadata.paymentPolicyId,returnPolicyId:c.metadata.returnPolicyId},pricingSummary:{price:{currency:p.currency,value:p.price.toFixed(2)}}} };
}
export function etsyPayload(p:EffectiveProduct) {
  const s=p.config;
  return {quantity:1,title:p.title,description:p.description,price:p.price,who_made:s.who_made,when_made:s.when_made,is_supply:s.eligibility==="Craft supply",taxonomy_id:Number(s.taxonomy_id),shipping_profile_id:Number(s.shipping_profile_id),readiness_state_id:Number(s.readiness_state_id),return_policy_id:Number(s.return_policy_id),type:"physical"};
}
export function depopPayload(p:EffectiveProduct) {
  const condition:Record<string,string>={new_with_tags:"brand_new",new_without_tags:"brand_new",excellent:"used_excellent",good:"used_good",fair:"used_fair"};
  return {address:{country_code:p.config.country_code,state:p.config.state||undefined},description:p.description,price_currency:p.currency,price_amount:p.price.toFixed(2),quantity:1,pictures:p.photos.map(x=>({url:x.url})),department:p.config.department,product_type:p.config.product_type,condition:condition[p.item.condition||""]||"used_good",brand_name:p.item.brand,attributes:objectArrays(p.config.attributes)||{},...(p.config.size_set_id?{size_set_id:Number(p.config.size_set_id),size_id:Number(p.config.size_id)}:{}),...(p.config.depop_shipping?{depop_shipping:parse(p.config.depop_shipping)}:{national_shipping_cost:p.config.national_shipping_cost})};
}
export function vintedPayload(p:EffectiveProduct) {
  return {item_reference:p.listing.id,title:p.title,description:p.description,brand:p.item.brand,catalog_id:Number(p.config.catalog_id),package_size_id:Number(p.config.package_size_id),currency:p.config.currency,price:Number(p.config.providerPrice),photo_urls:p.photos.map(x=>x.url),item_attributes:parse(p.config.item_attributes),...(p.config.size_id?{size_id:Number(p.config.size_id)}:{}),...(p.config.color_ids?{color_ids:parse(p.config.color_ids)}:{})};
}
export function metaPayload(p:EffectiveProduct,c:ProviderConnection) {
  const condition:Record<string,string>={new_with_tags:"new",new_without_tags:"new",excellent:"used_like_new",good:"used_good",fair:"used_fair"};
  return {id:p.listing.id,title:p.title,description:p.description,price:`${p.price.toFixed(2)} ${p.currency}`,condition:condition[p.item.condition||""]||"used",brand:p.item.brand||"N/A",availability:"in stock",link:p.config.link,image_link:p.config.image_link,partner_seller_id:c.metadata.sellerId,partner_item_country:p.config.partner_item_country,partner_product_location:p.config.partner_product_location||undefined};
}
