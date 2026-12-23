import { PageHeader } from "@/components/page-header";
import { requireIdentity } from "@/lib/auth/server";
import { signOut } from "@/app/auth/actions";
import { secondaryButton } from "@/components/listing/form-fields";
import Link from "next/link";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ signout?: string }>;
}) {
  const identity = await requireIdentity();

  const failed = (await searchParams).signout === "failed";
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Settings"
        description="Account, workspace preferences, and how your data is handled."
      />
      <section className="panel settings-section">
        <h2 className="text-base font-semibold">Your account</h2>
        <p className="mt-3 text-sm text-muted-foreground">Signed in as</p>
        <p className="mt-1 break-words text-sm font-medium">{identity.email}</p>
        {failed ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Sign out failed. Please retry.
          </p>
        ) : null}
        <form action={signOut} className="mt-5">
          <button className={secondaryButton}>Sign out of this browser</button>
        </form>
      </section>
      <section className="panel settings-section">
        <h2 className="text-base font-semibold">Workspace preferences</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Choose suggested marketplaces for new items on this browser. Every
          item can use different destinations.
        </p>
        <Link className={secondaryButton} href="/onboarding">
          Edit marketplace preferences
        </Link>
      </section>
      <section className="panel settings-section">
        <h2 className="text-base font-semibold">Data & privacy</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Inventory, sales and private photos are saved to your account. Item
          deletion includes photo cleanup and sale history. Use the private form
          to ask a question, request a copy of your data or request account
          deletion.
        </p>
        <Link href="/settings/privacy" className={secondaryButton}>
          Private data requests
        </Link>
        <div className="flex flex-wrap gap-4 text-sm text-brand">
          <Link href="/privacy" className="underline">
            Read the privacy notice
          </Link>
          <Link href="/marketplaces" className="underline">
            Manage marketplace authorization
          </Link>
        </div>
      </section>
      <p className="text-sm text-muted-foreground">
        Items saved in your browser workspace stay on that device.{" "}
        <Link href="/inventory/import" className="underline">
          Import a draft from this browser
        </Link>
      </p>
    </div>
  );
}
