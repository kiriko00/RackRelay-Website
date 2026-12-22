import { useRef, useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/icons";
import {
  channels,
  live,
  newOffer,
  validPrice,
  type Item,
} from "@/lib/desk/item";
import { preparePhoto } from "@/lib/desk/storage";
import { ChannelName, Glyph, Money, Photo } from "./parts";

export function Editor({
  item,
  change,
  save,
  busy,
  notify,
}: {
  item: Item;
  change: (item: Item) => void;
  save: (item: Item) => void;
  busy: boolean;
  notify: (message: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const picker = useRef<HTMLInputElement>(null);
  const all = item.offers.length === channels.length;
  const patch = (values: Partial<Item>) => {
    change({ ...item, ...values });
  };
  async function addPhotos(files: File[]) {
    if (loading || !files.length) return;
    if (item.photos.length + files.length > 12) {
      notify("Use up to 12 photos per item.");
      return;
    }
    setLoading(true);
    const photos = [...item.photos];
    try {
      for (const file of files) photos.push(await preparePhoto(file));
      patch({ photos });
    } catch {
      notify(
        "Check that each photo is a readable JPG, PNG or WebP up to 15 MB.",
      );
    } finally {
      setLoading(false);
    }
  }
  function move(n: number, direction: number) {
    const photos = [...item.photos];
    photos.splice(n + direction, 0, ...photos.splice(n, 1));
    patch({ photos });
  }
  function submit(prepare: boolean) {
    let issue = "";
    if (!item.title.trim()) issue = "Give your item a title to save it.";
    else if ((item.price || prepare) && !validPrice(item.price))
      issue = "Enter a positive price with up to two decimal places.";
    else if (item.retail && !validPrice(item.retail))
      issue = "Check the original retail price.";
    else if (prepare && !item.offers.length)
      issue = "Choose at least one marketplace.";
    if (issue) {
      notify(issue);
      return;
    }
    save({
      ...item,
      title: item.title.trim(),
      sku: item.sku.trim(),
      prepared: prepare,
    });
  }
  const textField = (
    label: string,
    key:
      | "title"
      | "brand"
      | "size"
      | "color"
      | "material"
      | "sku"
      | "location"
      | "retail",
    placeholder: string,
  ) => (
    <label className="rr-field">
      {label}
      <input
        value={item[key]}
        maxLength={250}
        onChange={(e) => patch({ [key]: e.target.value })}
        placeholder={placeholder}
      />
    </label>
  );
  const selectField = (
    label: string,
    key: "category" | "condition",
    options: string[],
  ) => (
    <label className="rr-field">
      {label}
      <select
        value={item[key]}
        onChange={(e) => patch({ [key]: e.target.value })}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {item[key] && !options.includes(item[key]) && (
          <option>{item[key]}</option>
        )}
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <div className="rr-banner" data-enter="">
        <Image src="/resale.webp" alt="" fill unoptimized priority />
        <div>
          <h1>{item.id ? "Edit item" : "Create a listing"}</h1>
          <p>
            {item.id
              ? "Changes here won’t update published listings."
              : "Add your item once, then tailor it for each marketplace."}
          </p>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(true);
        }}
      >
        <fieldset disabled={busy || loading} className="rr-split">
          <section className="rr-box rr-details">
            <div className="rr-between">
              <h2>
                <Icon name="tag" />
                Item details
              </h2>
              <button
                type="button"
                className="rr-link"
                onClick={() => submit(item.prepared)}
              >
                <Glyph name="save" />
                {item.prepared ? "Save changes" : "Save draft"}
              </button>
            </div>
            <div className="rr-stack">
              <div className="rr-between">
                <span className="rr-label">Photos</span>
                <span className="rr-dim">{item.photos.length} / 12</span>
              </div>
              {item.photos.length > 0 && (
                <div className="rr-photos">
                  {item.photos.map((photo, i) => (
                    <div key={i}>
                      <Photo photo={photo} />
                      <div>
                        <button
                          type="button"
                          disabled={!i}
                          aria-label={"Move photo " + (i + 1) + " earlier"}
                          onClick={() => move(i, -1)}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          aria-label={"Remove photo " + (i + 1)}
                          onClick={() =>
                            patch({
                              photos: item.photos.filter((_, n) => n !== i),
                            })
                          }
                        >
                          ×
                        </button>
                        <button
                          type="button"
                          disabled={i === item.photos.length - 1}
                          aria-label={"Move photo " + (i + 1) + " later"}
                          onClick={() => move(i, 1)}
                        >
                          →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <input
                hidden
                ref={picker}
                aria-label="Choose item photos"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  void addPhotos(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              {item.photos.length < 12 && (
                <button
                  type="button"
                  className="rr-drop"
                  data-over={dragging}
                  onClick={() => picker.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    void addPhotos(Array.from(e.dataTransfer.files));
                  }}
                >
                  <span className="rr-drop-icon">
                    <Glyph name="upload" />
                  </span>
                  <span>
                    {loading ? (
                      "Preparing photos…"
                    ) : (
                      <>
                        <b>Choose photos</b> or drag and drop
                      </>
                    )}
                  </span>
                  <small>JPG, PNG or WebP · Up to 15 MB each</small>
                </button>
              )}
              {item.photos.length > 0 && (
                <small>
                  First photo is the cover. Photos are saved as JPEG copies up
                  to 2,048 pixels.
                </small>
              )}
            </div>
            {textField(
              "Listing title",
              "title",
              "e.g. Vintage Levi’s 501 straight-leg jeans",
            )}
            <div className="rr-pair">
              <Money
                value={item.price}
                currency={item.currency}
                onPrice={(price) => patch({ price })}
                onCurrency={(currency) => patch({ currency })}
              />
              {selectField("Condition", "condition", [
                "New with tags",
                "New without tags",
                "Excellent",
                "Good",
                "Fair",
                "For parts or repair",
              ])}
              {selectField("Category", "category", [
                "Clothing",
                "Footwear",
                "Bags",
                "Accessories",
                "Jewelry",
                "Other",
              ])}
              {textField("Brand", "brand", "e.g. Levi’s")}
              {textField("Size", "size", "e.g. W30 L32")}
              {textField("Color", "color", "e.g. Light blue")}
            </div>
            <label className="rr-field">
              Description
              <textarea
                value={item.description}
                maxLength={10000}
                rows={5}
                placeholder="Describe the fit, measurements, condition and any flaws…"
                onChange={(e) => patch({ description: e.target.value })}
              />
            </label>
            <details>
              <summary>More details, SKU and storage</summary>
              <div className="rr-pair">
                {textField("Material", "material", "e.g. Cotton")}
                {textField(
                  "Retail price (" + item.currency + ")",
                  "retail",
                  "0.00",
                )}
                {textField("SKU", "sku", "Item code")}
                {textField(
                  "Storage location · private",
                  "location",
                  "e.g. Bin 4",
                )}
              </div>
            </details>
          </section>
          <aside className="rr-box rr-choices">
            <div className="rr-between">
              <h2>
                <Glyph name="shop" />
                Marketplaces
              </h2>
              <button
                className="rr-link"
                type="button"
                onClick={() =>
                  patch({
                    offers: all
                      ? item.offers.filter((o) => o.published)
                      : channels.map(
                          (c) =>
                            item.offers.find((o) => o.channel === c) ??
                            newOffer(c),
                        ),
                  })
                }
              >
                {all ? "Clear all" : "Select all"}
              </button>
            </div>
            <div className="rr-options">
              {channels.map((c) => {
                const chosen = item.offers.find((o) => o.channel === c);
                return (
                  <label key={c}>
                    <ChannelName channel={c} />
                    {chosen?.published ? (
                      <small>{live(chosen) ? "Listed" : "Removed"}</small>
                    ) : (
                      <input
                        type="checkbox"
                        role="switch"
                        checked={!!chosen}
                        onChange={() =>
                          patch({
                            offers: chosen
                              ? item.offers.filter((o) => o !== chosen)
                              : [...item.offers, newOffer(c)],
                          })
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <button type="submit" className="rr-primary">
              {item.prepared ? "Review changes" : "Prepare listings"}
              {item.offers.length ? " (" + item.offers.length + ")" : ""}
              <Glyph name="arrow" />
            </button>
            <p className="rr-dim">
              {item.prepared
                ? "Review saved details before updating each site."
                : "You’ll review each listing before posting."}
            </p>
          </aside>
        </fieldset>
      </form>
    </>
  );
}
