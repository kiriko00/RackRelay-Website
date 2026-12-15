import Link from "next/link";
import { brand } from "@/lib/brand";

export function Brand({ href = "/", subtitle }: { href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="brand">
      <span className="brand-wordmark">{brand.name}<span aria-hidden="true" className="brand-point">.</span></span>
      {subtitle && <span className="brand-subtitle">{subtitle}</span>}
    </Link>
  );
}
