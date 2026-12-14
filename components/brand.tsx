import Link from "next/link";
export function Brand({href="/",subtitle}:{href?:string;subtitle?:string}) {
  return <Link href={href} className="brand"><span className="brand-wordmark">Crosslisting<span aria-hidden="true" className="brand-point">.</span></span>{subtitle?<span className="brand-subtitle">{subtitle}</span>:null}</Link>;
}
