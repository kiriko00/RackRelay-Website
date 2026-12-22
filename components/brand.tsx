import Link from "next/link";
import { brand } from "@/lib/brand";

export function Brand({ href = "/", subtitle }: { href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="brand">
      <span className="brand-wordmark"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36" fill="none"><path d="M4 14 17 6a3 3 0 0 1 3 0l12 8-14 8Z" fill="currentColor"/><path d="m4 20 14 8 14-8M4 26l14 8 14-8" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round"/></svg>{brand.name}</span>
      {subtitle && <span className="brand-subtitle">{subtitle}</span>}
    </Link>
  );
}
