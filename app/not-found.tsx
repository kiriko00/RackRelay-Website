import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl space-y-5 px-5 py-16">
      <Brand/>
      <h1 className="text-2xl font-semibold">Page unavailable</h1>
      <p className="text-muted-foreground">Check the address or return to your listing workspace.</p>
      <Link className="button button-primary" href="/local">Open listing workspace</Link>
    </main>
  );
}
