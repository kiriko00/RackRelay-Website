import Link from "next/link";
export function Brand({href="/",subtitle}:{href?:string;subtitle?:string}) {
  return <Link href={href} className="inline-flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-md bg-brand text-white"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17 5H8L4 12l4 7h9M9 8l7 4-7 4M16 12H7" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"/></svg></span><span><span className="block text-base font-semibold tracking-tight">Crosslisting</span>{subtitle?<span className="mt-0.5 block text-xs text-muted-foreground">{subtitle}</span>:null}</span></Link>;
}
