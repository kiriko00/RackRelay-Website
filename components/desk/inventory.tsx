import { useState } from "react";
import { Icon } from "@/components/icons";
import {
  channels,
  effective,
  inventoryCsv,
  offerState,
  pending,
  type Item,
  type Offer,
} from "@/lib/desk/item";
import { manualMarketplaces } from "@/lib/manual/marketplaces";
import { download, listingKit } from "@/lib/desk/transfer";
import type { ImportMarketplace } from "@/lib/assisted/capabilities";
import { ChannelName, Glyph, Photo } from "./parts";

export function Inventory({
  items,
  page,
  notify,
  template,
}: {
  items: Item[];
  page: string;
  notify: (msg: string) => void;
  template: (items: Item[], channel: ImportMarketplace) => void;
}) {
  const [query, search] = useState("");
  const [filter, filterBy] = useState("");
  const [channel, setChannel] = useState("");
  const [selection, select] = useState<string[]>([]);
  const sales = page === "sales",
    listings = page === "listings";
  const title = sales ? "Sales" : listings ? "Listings" : "Inventory";
  const rows = items.flatMap((item) => {
    if (sales && !item.sale) return [];
    const offers: (Offer | undefined)[] = listings ? item.offers : [undefined];
    return offers.map((offer) => ({
      item,
      offer,
      status: offer
        ? offerState(item, offer)
        : item.sale
          ? "Sold"
          : item.prepared
            ? "Active"
            : "Draft",
    }));
  });
  const filters = listings
    ? [
        "Prepared",
        "Listed",
        "Remove listing",
        "Draft",
        "Needs price",
        "Removed",
        "Sold",
        "Closed",
      ]
    : sales
      ? ["Pending removals"]
      : ["Active", "Draft", "Sold"];
  const matches = (s: string) =>
    rows.filter(
      ({ item, status }) =>
        !s || (sales ? pending(item).length > 0 : s === status),
    );
  const visible = matches(filter).filter(
    ({ item, offer }) =>
      (!channel || channel === (offer?.channel ?? item.sale?.channel)) &&
      [item.title, item.sku, item.location, item.brand, item.size, offer?.title]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const selected = items.filter((i) => selection.includes(i.id));
  function exportCsv() {
    const selectedRows = selected.length
      ? selected
      : visible.map((r) => r.item);
    download(
      new Blob([inventoryCsv(selectedRows)], {
        type: "text/csv;charset=utf-8",
      }),
      "rackrelay-" + page + ".csv",
    );
  }
  return (
    <div className="rr-stack">
      <div className="rr-between rr-wrap">
        <h1>{title}</h1>
        <div className="rr-actions">
          {!sales && !listings && (
            <a className="rr-secondary" href="#storage">
              Import CSV
            </a>
          )}
          {!listings && (
            <button
              className="rr-secondary"
              disabled={!visible.length && !selected.length}
              onClick={exportCsv}
            >
              Export CSV
            </button>
          )}
          <a className="rr-primary" href="#new">
            <Icon name="plus" />
            New listing
          </a>
        </div>
      </div>
      <div className="rr-box rr-stack">
        <div className="rr-filters">
          {["", ...filters].map((f) =>
            f && listings && !matches(f).length ? null : (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => filterBy(f)}
              >
                {f || "All"} <span>{matches(f).length}</span>
              </button>
            ),
          )}
        </div>
        <div className="rr-actions">
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Search title, brand, SKU or location"
            aria-label={"Search " + title}
          />
          {(sales || listings) && (
            <select
              aria-label="Filter by marketplace"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              <option value="">All marketplaces</option>
              {channels.map((c) => (
                <option key={c} value={c}>
                  {manualMarketplaces[c].name}
                </option>
              ))}
              {sales && <option value="other">Other / in person</option>}
            </select>
          )}
        </div>
        {selected.length > 0 && (
          <div className="rr-actions">
            <button className="rr-link" onClick={() => select([])}>
              Clear {selected.length} selected
            </button>
            <button
              className="rr-secondary"
              onClick={() =>
                listingKit(selected)
                  .then((blob) => download(blob, "rackrelay-listings.zip"))
                  .catch((e) => notify(e.message))
              }
            >
              Listing ZIP
            </button>
            {(["ebay", "depop", "poshmark"] as const).map((c) => (
              <button
                key={c}
                className="rr-secondary"
                onClick={() => template(selected, c)}
              >
                {manualMarketplaces[c].name} template
              </button>
            ))}
          </div>
        )}
        {visible.length === 0 && (
          <div className="rr-empty">
            <Icon name={sales ? "sale" : listings ? "listing" : "inventory"} />
            <h2>
              {rows.length
                ? "No matches"
                : "No " +
                  (sales ? "sales" : listings ? "listings" : "items") +
                  " yet"}
            </h2>
            <p>
              {rows.length
                ? "Try another search or filter."
                : sales
                  ? "Open an item in your inventory and choose Record a sale."
                  : "Save an item or prepare a listing to see it here."}
            </p>
            <a className="rr-link" href={sales ? "#inventory" : "#new"}>
              {sales ? "Open inventory" : "Create a listing"}{" "}
              <Glyph name="arrow" />
            </a>
          </div>
        )}
        <div className="rr-rows">
          {visible.map(({ item, offer, status }) => {
            const price = offer ? effective(item, offer) : item;
            return (
              <div className="rr-row" key={item.id + offer?.channel}>
                {!sales && !listings && (
                  <input
                    aria-label={"Select " + item.title}
                    type="checkbox"
                    checked={selection.includes(item.id)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selection, item.id]
                          : selection.filter((id) => id !== item.id),
                      )
                    }
                  />
                )}
                <a
                  href={"#item/" + item.id + (offer ? "/" + offer.channel : "")}
                >
                  <span className="rr-thumb">
                    <Photo photo={item.photos[0]} />
                  </span>
                  <span>
                    <strong>{price.title}</strong>
                    <small>
                      {[item.sku, item.size, item.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  {offer ? (
                    <ChannelName channel={offer.channel} />
                  ) : sales && item.sale ? (
                    <span>
                      {item.sale.channel === "other"
                        ? "Other"
                        : manualMarketplaces[item.sale.channel].name}
                      <small>{item.sale.date}</small>
                    </span>
                  ) : (
                    <span>
                      {item.offers.length} marketplace
                      {item.offers.length === 1 ? "" : "s"}
                    </span>
                  )}
                  <span>
                    {item.sale
                      ? item.sale.currency + " " + item.sale.amount
                      : price.price
                        ? price.currency + " " + price.price
                        : "—"}
                  </span>
                  <span className="rr-status">
                    {!listings && pending(item).length
                      ? pending(item).length + " to remove"
                      : status}
                  </span>
                  <Icon name="chevron-right" />
                </a>
              </div>
            );
          })}
        </div>
        {listings && rows.length > 0 && (
          <small>
            Published and removed statuses reflect your own confirmations.
            Verify changes on each site.
          </small>
        )}
      </div>
    </div>
  );
}
