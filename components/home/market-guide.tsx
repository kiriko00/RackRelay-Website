"use client";

import { useState } from "react";
import { channels, type Channel } from "@/lib/desk/item";
import { marketplaceIdentity } from "@/lib/marketplaces";

const guides: Record<Channel, string> = {
  ebay: "Copy your details into eBay’s listing form. With Seller Hub Reports, you can also fill a draft template for several items at once.",
  depop:
    "Set a Depop price, copy your description and add photos in Selling Hub. Sellers with Bulk Listing can also fill a CSV template.",
  vinted:
    "Copy the description, download your photos and choose the condition and parcel size on Vinted before posting.",
  poshmark:
    "Bring your cover photo and description to Poshmark. Eligible sellers can also fill their official Bulk Upload template.",
  etsy: "For eligible items, copy your listing details into Shop Manager. Check the vintage or handmade requirements before posting.",
  grailed:
    "Prepare measurements and detail shots, then add the designer, category and shipping options on Grailed.",
  facebook_marketplace:
    "Copy your price and description, add the photos, then choose a pickup location and delivery options on Marketplace.",
};

export function MarketGuide() {
  const [selected, select] = useState<Channel>("ebay");
  return (
    <section
      className="home-wrap home-markets"
      id="markets"
      aria-label="Marketplace guides"
    >
      <div role="group" aria-label="Choose a marketplace to see how to list">
        {channels.map((channel) => (
          <button
            key={channel}
            type="button"
            aria-pressed={selected === channel}
            aria-controls="market-guide"
            onClick={() => select(channel)}
          >
            {
              marketplaceIdentity[
                channel === "facebook_marketplace" ? "facebook" : channel
              ].name
            }
          </button>
        ))}
      </div>
      <p id="market-guide" aria-live="polite" aria-atomic="true">
        {guides[selected]}
      </p>
    </section>
  );
}
