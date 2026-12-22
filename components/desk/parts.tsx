import Image from "next/image";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MarketplaceMark } from "@/components/marketplace-identity";
import { manualMarketplaces } from "@/lib/manual/marketplaces";
import { currencies, type Channel, type Currency } from "@/lib/desk/item";

const paths = {
  upload: "M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5",
  copy: "M9 8h10a2 2 0 0 1 2 2v10H9zM5 15H3V3h11v2",
  photos: "M3 5h18v14H3zM3 16l6-6 5 5 3-3 4 4M16 9h.01",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  device: "M3 4h18v13H3zM8 21h8m-4-4v4",
  edit: "M4 16 16 4l4 4L8 20H4zM14 6l4 4",
  check: "m4 13 5 5L20 6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1.2 1-2 1.2-2 2.8m0 3h.01",
  plus: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h8m-4-4v8",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  save: "M5 3h12l3 3v15H4V3zM8 3v6h8V3m0 18v-7H8v7",
  shop: "M4 10v10h16V10M2 9l2-6h16l2 6a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 9ZM9 20v-6h6v6",
};
export function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function ChannelName({ channel }: { channel: Channel }) {
  return (
    <span className="rr-channel">
      <span className="rr-mark">
        <MarketplaceMark
          id={channel === "facebook_marketplace" ? "facebook" : channel}
        />
      </span>
      {manualMarketplaces[channel].name}
    </span>
  );
}
export function Photo({ photo }: { photo?: Blob }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    const image = new window.Image();
    image.onload = () => setSrc(url);
    image.src = url;
    return () => {
      image.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  return photo && src ? (
    <Image src={src} alt="" width={160} height={160} unoptimized />
  ) : (
    <Icon name="tag" width={21} />
  );
}
export function Money({
  value,
  currency,
  onPrice,
  onCurrency,
  placeholder = "0.00",
  label = "Price",
}: {
  value: string;
  currency: Currency;
  onPrice: (value: string) => void;
  onCurrency: (code: Currency) => void;
  placeholder?: string;
  label?: string;
}) {
  return (
    <div className="rr-field">
      <span>{label}</span>
      <div className="rr-money">
        <select
          value={currency}
          aria-label={label + " currency"}
          onChange={(e) => onCurrency(e.target.value as Currency)}
        >
          {currencies.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
        <input
          aria-label={label}
          inputMode="decimal"
          maxLength={12}
          value={value}
          onChange={(e) => onPrice(e.target.value)}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
export function Copy({ value, label }: { value: string; label: string }) {
  const [state, set] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      set("Copied");
      setTimeout(() => set(""), 1800);
    } catch {
      set("Select text to copy");
    }
  }
  return (
    <button
      type="button"
      className="rr-link"
      aria-label={"Copy " + label}
      onClick={copy}
    >
      <Glyph name={state === "Copied" ? "check" : "copy"} />
      <span aria-live="polite">{state || "Copy " + label}</span>
    </button>
  );
}
