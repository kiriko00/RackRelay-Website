"use client";

import Image from "next/image";
import Link from "next/link";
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

export function marketName(channel: Channel) {
  return marketplaceIdentity[
    channel === "facebook_marketplace" ? "facebook" : channel
  ].name;
}

type GuideProps = {
  item: {
    photo: string;
    title: string;
    name: string;
    detail: string;
    price: number;
  };
  selected: Channel;
  select: (channel: Channel) => void;
  price: string;
  update: (value: string) => void;
};

export function MarketGuide({
  item,
  selected,
  select,
  price,
  update,
}: GuideProps) {
  const name = marketName(selected);
  return (
    <section className="home-process" id="workflow" aria-label="How it works">
      <div className="home-process-head">
        <h2>
          Same item.
          <br />
          <em>Different prices.</em>
        </h2>
        <p>
          Choose a marketplace and change the price. Switch back and you’ll see
          what you entered. Your original price stays the same.
        </p>
      </div>
      <div className="home-markets" id="markets">
        <div
          className="home-selector"
          role="group"
          aria-label="Choose a marketplace"
        >
          {channels.map((channel) => (
            <button
              key={channel}
              type="button"
              aria-pressed={selected === channel}
              aria-controls="market-guide"
              onClick={() => select(channel)}
            >
              {marketName(channel)}
            </button>
          ))}
        </div>
        <div className="home-example">
          <Image
            src={"/demo/" + item.photo + ".jpg"}
            width={540}
            height={630}
            alt={item.name}
            unoptimized
          />
          <div>
            <span className="rack-label">Sample inventory</span>
            <h3>{item.name}</h3>
            <p>{item.detail}</p>
            <p>
              Original price <b>${item.price}</b>
            </p>
          </div>
        </div>
        <div id="market-guide">
          <div aria-live="polite">
            <span className="rack-label">{name} listing</span>
            <h3>{selected === "ebay" ? item.name : item.title}</h3>
          </div>
          <label>
            {name} price (USD)
            <span>
              $
              <input
                aria-label={name + " price in dollars"}
                value={price}
                inputMode="numeric"
                onChange={(e) => {
                  if (/^\d{0,5}$/.test(e.target.value)) update(e.target.value);
                }}
              />
            </span>
          </label>
          <p>{guides[selected]}</p>
          <Link href="/local#new" prefetch={false}>
            Prepare your own listing <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
