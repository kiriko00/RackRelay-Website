import type { Marketplace,MarketplaceListing } from "../supabase/database.types";
export const manualMarketplaces:Record<Marketplace,{name:string;url:string;listingPath:string;hosts:readonly string[]}>={
  ebay:{name:"eBay",url:"https://www.ebay.com/",listingPath:"/itm/",hosts:["ebay.com","www.ebay.com","www.sandbox.ebay.com","ebay.co.uk","www.ebay.co.uk","www.ebay.de","www.ebay.fr"]},
  etsy:{name:"Etsy",url:"https://www.etsy.com/",listingPath:"/listing/",hosts:["etsy.com","www.etsy.com"]},
  depop:{name:"Depop",url:"https://www.depop.com/",listingPath:"/products/",hosts:["depop.com","www.depop.com"]},
  vinted:{name:"Vinted",url:"https://www.vinted.com/",listingPath:"/items/",hosts:["vinted.com","www.vinted.com","vinted.co.uk","www.vinted.co.uk","www.vinted.fr","www.vinted.de","www.vinted.it","www.vinted.es","www.vinted.nl","www.vinted.pt","www.vinted.be","www.vinted.pl"]},
  poshmark:{name:"Poshmark",url:"https://poshmark.com/",listingPath:"/listing/",hosts:["poshmark.com","www.poshmark.com"]},
  grailed:{name:"Grailed",url:"https://www.grailed.com/",listingPath:"/listings/",hosts:["grailed.com","www.grailed.com"]},
  facebook_marketplace:{name:"Facebook Marketplace",url:"https://www.facebook.com/marketplace/",listingPath:"/marketplace/item/",hosts:["facebook.com","www.facebook.com","m.facebook.com"]},
};
export function validManualUrl(provider:Marketplace,value:string) {
  try {const u=new URL(value);return value.length<=2000&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&manualMarketplaces[provider].hosts.includes(u.hostname)&&u.pathname.startsWith(manualMarketplaces[provider].listingPath)&&u.pathname.length>manualMarketplaces[provider].listingPath.length;}catch{return false;}
}
export function listingUrl(listing:MarketplaceListing) {const url=listing.connection_id?listing.external_listing_url:listing.manual_listing_url||listing.external_listing_url;return url&&validManualUrl(listing.marketplace,url)?url:null;}
export function manualListingPrice(listing:MarketplaceListing,masterPrice:number|null):{amount:number|null;currency:string|null} {
  if(listing.marketplace!=="vinted")return {amount:listing.price_override??masterPrice,currency:"USD"};
  const specifics=listing.marketplace_specifics;
  if(!specifics||typeof specifics!=="object"||Array.isArray(specifics))return {amount:null,currency:null};
  const currency=specifics.currency,price=specifics.providerPrice;
  return (currency==="EUR"||currency==="GBP")&&typeof price==="string"&&/^\d+(\.\d{1,2})?$/.test(price)&&Number.isFinite(Number(price))&&Number(price)>0?{amount:Number(price),currency}:{amount:null,currency:null};
}
export function confirmationLabel(listing:MarketplaceListing) {
  if(listing.manual_removed_at&&!listing.connection_id)return listing.manual_published_at?"Removal confirmed by you":"Not listed · user confirmed";
  if(listing.status==="sold")return listing.connection_id&&listing.external_state==="sold"?"Sold · API reported":"Sold · recorded in inventory";
  if(listing.manual_published_at&&!listing.connection_id||listing.external_state==="manually_confirmed_live")return "Published · user confirmed";
  if(listing.connection_id&&listing.external_state==="live")return "Live · API confirmed";
  if(listing.connection_id&&listing.external_state==="delisted")return "Removed · API confirmed";
  if(listing.status==="live")return "Live state · verification unavailable";
  return listing.external_state==="publishing"?"Provider processing · unconfirmed":"Prepared in Crosslisting";
}
