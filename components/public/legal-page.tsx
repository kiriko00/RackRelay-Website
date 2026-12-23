import Link from "next/link";
import { Brand } from "@/components/brand";

export function LegalPage({ title, sections, contact }: { title: string; sections: [string, string][]; contact?: string }) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="mx-auto max-w-3xl px-5 py-7"><Brand/></header>
      <main className="mx-auto max-w-3xl space-y-8 px-5 pb-14 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2 className="text-lg font-semibold">{heading}</h2>
            <p className="mt-2 max-w-prose text-sm leading-7 text-muted-foreground">{text}</p>
          </section>
        ))}
        {contact && <section>
          <h2 className="text-lg font-semibold">Data requests</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">Request a copy or deletion of your account data from your Rackrelay email address. We’ll verify account ownership before processing. Please keep passwords and marketplace credentials out of your message.</p>
          <a className="text-sm text-brand underline" href={`mailto:${contact}`}>{contact}</a>
        </section>}
        <nav aria-label="Project links" className="flex flex-wrap gap-5 text-sm text-brand underline">
          <Link href="/">Home</Link><Link href="/settings/privacy" prefetch={false}>Private data requests</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
        </nav>
      </main>
    </div>
  );
}
