import { useState } from "react";
import { Icon } from "@/components/icons";
import {
  assistedCapabilities,
  isImportMarketplace,
} from "@/lib/assisted/capabilities";
import { manualMarketplaces, validManualUrl } from "@/lib/manual/marketplaces";
import {
  channels,
  confirmListing,
  effective,
  listingFields,
  listingText,
  live,
  offerState,
  pending,
  recordSale,
  removeListing,
  updateOffer,
  validPrice,
  type Item,
  type Offer,
  type Sale,
} from "@/lib/desk/item";
import { download, listingKit, photoFile } from "@/lib/desk/transfer";
import { ChannelName, Copy, Glyph, Money, Photo } from "./parts";

type ReviewProps = {
  item: Item;
  save: (item: Item) => void;
  remove: () => void;
  notify: (msg: string) => void;
  busy: boolean;
  initial?: string;
  template: (o: Offer) => void;
};
function SalePanel({ item, save }: { item: Item; save: (i: Item) => void }) {
  const now = new Date();
  const today = new Date(now.getTime() - 60000 * now.getTimezoneOffset())
    .toISOString()
    .slice(0, 10);
  const [sale, set] = useState<Sale>({
    channel: "other",
    amount: item.price,
    currency: item.currency,
    date: today,
  });
  if (item.sale)
    return (
      <div className="rr-box rr-stack">
        <h2>Sale recorded</h2>
        <p>
          {item.sale.channel === "other"
            ? "Other sale"
            : manualMarketplaces[item.sale.channel].name}{" "}
          · {item.sale.currency} {item.sale.amount} · {item.sale.date}
        </p>
        <p>
          {pending(item).length
            ? "Remove the remaining listings on each site and confirm them below."
            : "No outstanding removals for listings you marked live."}
        </p>
      </div>
    );
  return (
    <details className="rr-box rr-sale">
      <summary>Record a sale</summary>
      <div className="rr-stack">
        <label className="rr-field">
          Sold on
          <select
            value={sale.channel}
            onChange={(e) => {
              const channel = e.target.value as Sale["channel"];
              const o = item.offers.find((o) => o.channel === channel);
              const values = o ? effective(item, o) : item;
              set({
                ...sale,
                channel,
                amount: values.price,
                currency: values.currency,
              });
            }}
          >
            <option value="other">Other / in person</option>
            {channels.map((c) => (
              <option key={c} value={c}>
                {manualMarketplaces[c].name}
              </option>
            ))}
          </select>
        </label>
        <Money
          label="Sale amount"
          value={sale.amount}
          currency={sale.currency}
          onPrice={(amount) => set({ ...sale, amount })}
          onCurrency={(currency) => set({ ...sale, currency })}
        />
        <label className="rr-field">
          Sale date
          <input
            type="date"
            value={sale.date}
            max={today}
            onChange={(e) => set({ ...sale, date: e.target.value })}
          />
        </label>
        <small>
          This closes the item here. Remove any other live listings yourself.
        </small>
        <button
          className="rr-primary"
          disabled={!sale.date || sale.date > today || !validPrice(sale.amount)}
          onClick={() => {
            if (
              confirm(
                "Mark this item sold? This sale is final in your inventory.",
              )
            )
              save(recordSale(item, sale));
          }}
        >
          Confirm sale
        </button>
      </div>
    </details>
  );
}
function OfferForm({
  item,
  offer,
  save,
  notify,
  template,
}: { item: Item; offer: Offer } & Pick<
  ReviewProps,
  "save" | "notify" | "template"
>) {
  const [draft, set] = useState(offer);
  const [link, setLink] = useState("");
  const [confirmed, check] = useState(false);
  const c = offer.channel;
  const state = offerState(item, offer);
  const prepared = state === "Prepared";
  const data = effective(item, offer);
  const name = manualMarketplaces[c].name;
  const tool = assistedCapabilities[c].manual;
  const dirty =
    offer.title !== draft.title ||
    offer.description !== draft.description ||
    offer.price !== draft.price ||
    offer.currency !== draft.currency;
  const editable = !item.sale && !offer.removed;
  const fields = listingFields(item, offer);
  async function share() {
    try {
      const files = item.photos.map(photoFile);
      if (
        !navigator.share ||
        !files.length ||
        !navigator.canShare?.({ files })
      ) {
        notify(
          "File sharing is unavailable here. Download the ZIP or tap individual photos instead.",
        );
        return;
      }
      await navigator.share({
        files,
        title: data.title,
        text: data.description,
      });
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        notify("Sharing failed. Download the photos instead.");
    }
  }
  return (
    <section className="rr-box rr-stack rr-review">
      <div className="rr-between">
        <h2>
          <ChannelName channel={c} />
        </h2>
        <span className="rr-status">{state}</span>
      </div>
      {editable && (
        <details open={dirty || state === "Needs price" || undefined}>
          <summary>Customize for {name}</summary>
          <div className="rr-stack">
            <p className="rr-dim">
              Leave fields empty to use the item details. Enter a new price for
              a different currency. Changes stay here until you update the
              marketplace yourself.
            </p>
            <label className="rr-field">
              Custom title
              <input
                maxLength={250}
                value={draft.title}
                onChange={(e) => set({ ...draft, title: e.target.value })}
                placeholder={item.title}
              />
            </label>
            <label className="rr-field">
              Custom description
              <textarea
                rows={4}
                maxLength={10000}
                value={draft.description}
                onChange={(e) => set({ ...draft, description: e.target.value })}
                placeholder={item.description}
              />
            </label>
            <Money
              label="Custom price"
              value={draft.price}
              currency={draft.currency ?? item.currency}
              onPrice={(price) => set({ ...draft, price })}
              onCurrency={(currency) =>
                set({
                  ...draft,
                  currency: currency === item.currency ? undefined : currency,
                  price: "",
                })
              }
              placeholder={
                draft.currency && draft.currency !== item.currency
                  ? "Enter amount"
                  : item.price
              }
            />
            <div className="rr-actions">
              <button
                className="rr-primary"
                disabled={!dirty || (!!draft.price && !validPrice(draft.price))}
                onClick={() => save(updateOffer(item, draft))}
              >
                Save variations
              </button>
              <button className="rr-secondary" onClick={() => set(offer)}>
                Cancel
              </button>
              <button
                className="rr-link"
                onClick={() =>
                  set({
                    ...offer,
                    title: "",
                    description: "",
                    price: "",
                    currency: undefined,
                  })
                }
              >
                Use item details
              </button>
            </div>
          </div>
        </details>
      )}
      {dirty ? (
        <p>Save or cancel these variations before transferring this listing.</p>
      ) : (
        <>
          {editable && (
            <>
              <div className="rr-between">
                <h3>Listing details</h3>
                <Copy label="all" value={listingText(item, offer)} />
              </div>
              <div className="rr-fields">
                {fields.map(([label, value]) => (
                  <div key={label}>
                    <div>
                      <small>{label}</small>
                      <p>{value}</p>
                    </div>
                    <Copy value={value} label={label.toLowerCase()} />
                  </div>
                ))}
              </div>
              {!data.description && (
                <p className="rr-dim">Add a description before posting.</p>
              )}
            </>
          )}
          {offer.link && validManualUrl(c, offer.link) && (
            <a
              className="rr-link"
              href={offer.link}
              target="_blank"
              rel="noreferrer"
            >
              View on {name} ↗
            </a>
          )}
          {offer.published && (
            <p className="rr-dim">
              You confirmed publication on{" "}
              {new Date(offer.published).toLocaleDateString()}.
              {offer.removed
                ? " You confirmed removal on " +
                  new Date(offer.removed).toLocaleDateString() +
                  "."
                : ""}
            </p>
          )}
          {live(offer) && item.sale?.channel !== c && (
            <button
              className="rr-secondary"
              onClick={() => {
                if (
                  confirm(
                    "Have you personally verified that this listing is no longer live on " +
                      name +
                      "?",
                  )
                )
                  save(removeListing(item, offer));
              }}
            >
              Confirm removal from {name}
            </button>
          )}
          {prepared && (
            <>
              <div className="rr-stack">
                <h3>Finish on {name}</h3>
                <p>{tool.instructions}</p>
                <div className="rr-actions">
                  {data.description && (
                    <a
                      className="rr-primary"
                      href={tool.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        if (!navigator.clipboard) {
                          notify(
                            "Copy unavailable. Select your description manually.",
                          );
                          return;
                        }
                        navigator.clipboard
                          .writeText(data.description)
                          .then(() =>
                            notify(
                              "Description copied. Paste it into the seller form.",
                            ),
                          )
                          .catch(() =>
                            notify(
                              "Clipboard blocked. Copy the description manually.",
                            ),
                          );
                      }}
                    >
                      Copy description & open {name}
                      <Icon name="external" />
                    </a>
                  )}
                  <a
                    className={data.description ? "rr-secondary" : "rr-primary"}
                    href={tool.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open {name}
                    <Icon name="external" />
                  </a>
                  <button
                    className="rr-secondary"
                    onClick={() =>
                      listingKit([item], c)
                        .then((blob) => download(blob, c + "-listing.zip"))
                        .catch((e) => notify(e.message))
                    }
                  >
                    <Glyph name="download" />
                    Listing ZIP
                  </button>
                  {isImportMarketplace(c) && data.currency === "USD" && (
                    <button
                      className="rr-secondary"
                      onClick={() => template(offer)}
                    >
                      Fill import template
                    </button>
                  )}
                  {item.photos.length > 0 && (
                    <button className="rr-link" onClick={share}>
                      Share photos
                    </button>
                  )}
                </div>
                <small>
                  The seller page opens without your data. Paste the fields and
                  upload the photos there. ZIP contains text and any photos for
                  manual use.
                </small>
              </div>
              <div className="rr-stack">
                <h3>Track publication</h3>
                <label className="rr-field">
                  Listing URL (optional)
                  <input
                    type="url"
                    placeholder={"Paste your " + name + " listing URL"}
                    maxLength={2000}
                    value={link}
                    onChange={(e) => {
                      setLink(e.target.value);
                      check(false);
                    }}
                  />
                </label>
                {link && !validManualUrl(c, link.trim()) && (
                  <p role="alert">
                    Use an official {name} listing URL or leave it blank.
                  </p>
                )}
                <label className="rr-check">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => check(e.target.checked)}
                  />
                  I published this listing and verified it is live on {name}.
                </label>
                <button
                  className="rr-primary"
                  disabled={
                    !confirmed || (!!link && !validManualUrl(c, link.trim()))
                  }
                  onClick={() => save(confirmListing(item, c, link.trim()))}
                >
                  Confirm publication
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
export function Review({
  item,
  save,
  remove,
  busy,
  initial,
  notify,
  template,
}: ReviewProps) {
  const selected =
    item.offers.find((o) => o.channel === initial) ??
    pending(item)[0] ??
    item.offers[0];
  return (
    <fieldset className="rr-stack" disabled={busy}>
      <div className="rr-between rr-wrap">
        <a className="rr-link" href="#inventory">
          <Glyph name="back" />
          Inventory
        </a>
        <div className="rr-actions">
          {!item.sale && (
            <a className="rr-secondary" href={"#edit/" + item.id}>
              <Glyph name="edit" />
              Edit item
            </a>
          )}
          <a className="rr-secondary" href={"#duplicate/" + item.id}>
            Duplicate
          </a>
          {!item.offers.some(
            (o) => live(o) && o.channel !== item.sale?.channel,
          ) && (
            <button className="rr-link" onClick={remove}>
              Delete item
            </button>
          )}
        </div>
      </div>
      <div className="rr-split rr-transfer">
        <aside className="rr-stack">
          <div className="rr-box rr-stack">
            <h1>{item.title}</h1>
            <p>
              {[item.brand, item.size, item.sku, item.location]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>
              {item.currency} {item.price}
            </p>
            {item.photos.length > 0 && (
              <>
                <div className="rr-photos">
                  {item.photos.map((p, i) => (
                    <button
                      key={i}
                      aria-label={"Download photo " + (i + 1)}
                      onClick={() => download(p, photoFile(p, i).name)}
                    >
                      <Photo photo={p} />
                    </button>
                  ))}
                </div>
                <small>Select a photo to download it.</small>
              </>
            )}
            {item.offers.map((o) => (
              <a
                className="rr-between rr-tab"
                aria-current={o === selected ? "page" : undefined}
                key={o.channel}
                href={"#item/" + item.id + "/" + o.channel}
              >
                <ChannelName channel={o.channel} />
                <small>{offerState(item, o)}</small>
              </a>
            ))}
            {item.offers.some((o) => offerState(item, o) === "Prepared") && (
              <button
                className="rr-secondary"
                onClick={() =>
                  listingKit([item])
                    .then((blob) => download(blob, "listings.zip"))
                    .catch((e) => notify(e.message))
                }
              >
                <Glyph name="download" />
                Download all prepared listings
              </button>
            )}
          </div>
          <SalePanel key={item.id} item={item} save={save} />
        </aside>
        {selected && (item.prepared || item.sale || selected.published) ? (
          <OfferForm
            key={selected.channel + ":" + item.revision}
            item={item}
            offer={selected}
            save={save}
            notify={notify}
            template={template}
          />
        ) : (
          <div className="rr-box rr-stack">
            <h2>{item.sale ? "Sold item" : "Saved draft"}</h2>
            <p>{item.description}</p>
            {!item.sale && (
              <a className="rr-primary" href={"#edit/" + item.id}>
                Continue editing
              </a>
            )}
          </div>
        )}
      </div>
    </fieldset>
  );
}
