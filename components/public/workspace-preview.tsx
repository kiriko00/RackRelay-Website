"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { assistedCapabilities } from "@/lib/assisted/capabilities";
import { money } from "@/lib/inventory/presentation";

const destinations = ["ebay", "depop", "poshmark"] as const;
type Destination = typeof destinations[number];
const names: Record<Destination, string> = { ebay: "eBay", depop: "Depop", poshmark: "Poshmark" };
const methods: Record<Destination, string> = {
  ebay: "Seller Hub draft CSV or manual preparation",
  depop: "Selling Hub CSV or manual preparation",
  poshmark: "Eligible Bulk Upload accounts or manual preparation",
};

function samplePrice(value: string) {
  const price = Number(value);
  return /^\d+(?:\.\d{1,2})?$/.test(value) && price >= 1 && price <= 99999 ? price : null;
}

type StoryItem = { title: string; description: string; price: number; size: string; sku: string; photo: string };

export function ListingStory({ item, access }: { item: StoryItem; access: { href: string; label: string } }) {
  const [prepared, setPrepared] = useState(false);
  const [masterPrice, setMasterPrice] = useState(String(item.price));
  const [selected, setSelected] = useState<Destination[]>(["ebay", "depop"]);
  const [focus, setFocus] = useState<Destination>("ebay");
  const [overrides, setOverrides] = useState<Partial<Record<Destination, string>>>({});
  const [descriptions, setDescriptions] = useState<Partial<Record<Destination, string>>>({});
  const resultRef = useRef<HTMLDivElement>(null);
  const shown = selected.includes(focus) ? focus : selected[0];

  useEffect(() => {
    if (prepared) resultRef.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [prepared]);

  function toggle(destination: Destination) {
    setSelected(selected.includes(destination) ? selected.filter((id) => id !== destination) : [...selected, destination]);
  }

  return (
    <section className="listing-story" data-stage={prepared ? "listings" : "master"} aria-labelledby="public-title">
      <div className="story-layout">
        <div className="story-intro">
          <h1 id="public-title">The inventory behind every listing.</h1>
          <p>Catalog a piece once, tailor it for each marketplace, and keep track of where it’s listed.</p>
          <div className="story-actions">
            <Link href={access.href} className="story-primary">{access.label} <span aria-hidden="true">↗</span></Link>
            <a href="#listing-story" className="story-jump">Try a sample <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <figure className="story-image">
          <Image src={item.photo} alt="Category reference photo of an indigo jacket with a contrast collar" fill preload sizes="(max-width: 720px) 100vw, 55vw"/>
          <figcaption>Workwear / Category reference photo</figcaption>
        </figure>
        <div className="story-workbench" id="listing-story">
          <div className="story-index"><span>Interactive sample</span><span>Size {item.size} / {item.sku}</span></div>
          <h2>{item.title}</h2>
          <form className="story-form" onSubmit={(event) => {
            event.preventDefault();
            if (selected.length) setPrepared(true);
          }}>
            <label className="story-price">Master price (USD)
              <input type="number" min="1" max="99999" step=".01" required inputMode="decimal" value={masterPrice}
                onChange={(event) => setMasterPrice(event.target.value)}/>
            </label>
            <fieldset>
              <legend>Choose marketplaces</legend>
              <div className="story-channels">
                {destinations.map((id) => <label key={id}>
                  <input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)}/>
                  {names[id]}
                </label>)}
              </div>
            </fieldset>
            {!prepared && <button className="story-prepare" disabled={!selected.length}>Prepare sample listings <span aria-hidden="true">→</span></button>}
          </form>
          <div role="status" className="sr-only">{prepared ? `${selected.length} sample listings prepared` : ""}</div>
          {prepared && <div className="story-result">
            {shown ? <>
              <div ref={resultRef} className="story-result-index" role="group" aria-label="Prepared listings">
                {selected.map((id) => <button type="button" key={id} aria-pressed={id === shown} onClick={() => setFocus(id)}>
                  <span>{names[id]}</span><span>{money(samplePrice(overrides[id] || masterPrice))}</span>
                </button>)}
              </div>
              <div className="story-listing" key={shown}>
                <h3>{names[shown]} listing</h3>
                <label>Price override (USD)
                  <input type="number" min="1" max="99999" step=".01" inputMode="decimal" placeholder={masterPrice}
                    value={overrides[shown] ?? ""} onChange={(event) => setOverrides({ ...overrides, [shown]: event.target.value })}/>
                </label>
                <div className="story-description">
                  <label htmlFor="story-description">Description</label>
                  <textarea id="story-description" rows={2} maxLength={300} value={descriptions[shown] ?? item.description}
                    onChange={(event) => setDescriptions({ ...descriptions, [shown]: event.target.value })}/>
                </div>
                <p>{methods[shown]} · {assistedCapabilities[shown].eligibility}</p>
              </div>
            </> : <p>Choose a marketplace to view its listing.</p>}
          </div>}
          <Link className="story-demo" href="/demo">Explore the full demo <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </section>
  );
}
