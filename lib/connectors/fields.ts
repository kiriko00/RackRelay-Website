import type { Provider } from "./contracts";
export interface ProviderField { key:string; label:string; hint?:string; options?:string[] }
// Listing-local values only; no credentials. Provider IDs must come from the
// seller's official taxonomy/policies, never guessed from universal categories.
export const providerFields: Record<Provider, ProviderField[]> = {
  ebay:[
    {key:"categoryId",label:"eBay leaf category ID"},
    {key:"condition",label:"eBay condition",options:["NEW","NEW_OTHER","NEW_WITH_DEFECTS","USED_EXCELLENT","USED_VERY_GOOD","USED_GOOD","USED_ACCEPTABLE","PRE_OWNED_GOOD","PRE_OWNED_FAIR"]},
    {key:"aspects",label:"Category aspects (JSON object of string arrays)",hint:'Example: {"Brand":["Levi’s"],"Size":["M"]}. Use the category taxonomy requirements.'},
  ],
  etsy:[
    {key:"eligibility",label:"Etsy eligibility",options:["Vintage (20+ years)","Handmade","Craft supply"]},
    {key:"eligibilityConfirmed",label:"I have verified Etsy eligibility",options:["yes"]},
    {key:"who_made",label:"Who made it",options:["i_did","someone_else","collective"]},
    {key:"when_made",label:"When made",options:["made_to_order","2020_2026","2010_2019","2007_2009","before_2007","2000_2006","1990s","1980s","1970s","1960s","1950s","1940s","1930s","1920s","1910s","1900s","1800s","1700s","before_1700"]},
    {key:"manufactureYear",label:"Vintage manufacture year (if vintage)"},
    {key:"taxonomy_id",label:"Etsy taxonomy ID"},
    {key:"shipping_profile_id",label:"Shipping profile ID"},
    {key:"readiness_state_id",label:"Processing profile / readiness state ID"},
    {key:"return_policy_id",label:"Return policy ID"},
  ],
  depop:[
    {key:"country_code",label:"Seller country code"}, {key:"state",label:"Seller region/state"},
    {key:"department",label:"Depop department",options:["womenswear","menswear","kidswear","everything-else"]},
    {key:"product_type",label:"Depop product type (taxonomy value)"},
    {key:"size_set_id",label:"Size set ID (when category requires)"}, {key:"size_id",label:"Size ID (when category requires)"},
    {key:"attributes",label:"Depop attributes (JSON object of string arrays)"},
    {key:"depop_shipping",label:"Depop shipping configuration (JSON)",hint:"Use address_id, shipping_provider_id, parcel_size_id, payer from your seller shipping options."},
    {key:"national_shipping_cost",label:"Manual national shipping (only if seller eligible)"},
    {key:"manualShippingEligible",label:"MANUAL shipping verified available",options:["yes"]},
  ],
  vinted:[
    {key:"currency",label:"Vinted currency",options:["EUR","GBP"]},
    {key:"providerPrice",label:"Vinted price in selected currency (no conversion)"},
    {key:"catalog_id",label:"Vinted leaf catalog ID"}, {key:"package_size_id",label:"Package size ID"},
    {key:"size_id",label:"Size ID (when catalog requires)"},
    {key:"item_attributes",label:"Item attributes (JSON array, including ontology condition)"},
    {key:"color_ids",label:"Color IDs (JSON array, maximum two)"},
  ],
  facebook_marketplace:[
    {key:"link",label:"Public product page URL",hint:"Must be a real publicly accessible product page, not the private inventory detail page."},
    {key:"image_link",label:"Public JPEG/PNG image URL",hint:"At least 500×500 pixels, maximum 8 MB; a stable URL the partner feed can retrieve."},
    {key:"partner_item_country",label:"Approved catalog country"},
    {key:"partner_product_location",label:"Product location"},
  ],
};
