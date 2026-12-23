import Link from "next/link";
import { Brand } from "@/components/brand";

export function WorkspaceAccess({ portfolio = false }: { portfolio?: boolean }) {
  return (
    <main className="mx-auto min-h-svh max-w-2xl space-y-6 px-5 py-12">
      <Brand/>
      <h1 className="text-3xl font-semibold">Explore the workspace</h1>
      <p className="max-w-prose leading-7 text-muted-foreground">
        {portfolio ? "Account access is currently unavailable." : "New account creation is currently unavailable."} You can create listings and track real sales in this browser without an account.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link className="button button-primary" href="/local">Open listing workspace</Link>
        {!portfolio && <Link className="button button-secondary" href="/sign-in">Sign in</Link>}
      </div>
      <div className="flex gap-5 text-sm"><Link href="/privacy" className="underline">Privacy</Link><Link href="/terms" className="underline">Terms</Link></div>
    </main>
  );
}
