import Link from "next/link";
import { brand } from "@/lib/brand";

type BrandProps = {
  href?: string;
  subtitle?: string;
};

export function Brand({ href = "/", subtitle }: BrandProps) {
  return (
    <Link href={href} className="brand">
      <span className="brand-wordmark">
        <svg
          aria-hidden="true"
          width="46"
          height="32"
          viewBox="0 0 47 32"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M9 2h12l-2 6H7zm-3 9h12l-2 6H4zm-3 9h12l-3 10H0zM24 2h11c8 0 12 3 11 9-1 5-4 8-10 9l7 10H32l-8-13-4 13h-6zm6 6-2.1 7H32c3 0 5-1.2 5.6-3.8C38 9 36.5 8 34 8z"
          />
        </svg>
        {brand.name}
      </span>
      {subtitle && <span className="brand-subtitle">{subtitle}</span>}
    </Link>
  );
}
