import Image from "next/image";

export function ItemPhoto({ url, title, unavailable = false, large = false }: { url?: string | null; title: string; unavailable?: boolean; large?: boolean }) {
  return <div className={`item-photo ${large ? "item-photo-large" : ""}`}>
    {url ? <Image src={url} alt={url.startsWith("/demo/") ? "Sample category reference photo" : title} fill unoptimized loading={large ? "eager" : "lazy"} sizes={large ? "480px" : "80px"} className={large?"object-contain":"object-cover"} /> : <span className="grid h-full place-items-center p-1 text-center text-xs text-muted-foreground">{unavailable ? "Photo unavailable" : "No photo"}</span>}
  </div>;
}
