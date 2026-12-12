import Link from "next/link";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { MarketplaceSummary } from "@/components/dashboard/marketplace-summary";
import { RecentInventory } from "@/components/dashboard/recent-inventory";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { getDashboardCounts, getInventory } from "@/lib/inventory/queries";
import { getListings } from "@/lib/inventory/records";
import { RemovalTaskList } from "@/components/inventory/removal-task-list";
import { secondaryButton } from "@/components/listing/form-fields";

export default async function DashboardPage() {
  const [counts, { items },removals] = await Promise.all([getDashboardCounts(), getInventory(undefined, 1, 5, true),getListings("removals",1)]);
  return (
    <div className="mx-auto w-full max-w-[1480px] space-y-6">
      <PageHeader
        title="Dashboard"
        description="Your inventory, marketplace coverage, and next actions in one place."
        action={
          <Link
            href="/create-listing"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-white outline-none transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Icon name="plus" className="size-4" />
            Create listing
          </Link>
        }
      />

      {!items.length?<section className="panel flex flex-wrap items-center justify-between gap-5 p-6"><div><h2 className="font-semibold">Welcome to your workspace</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Start with one item. Choose your destinations and prepare listings manually while API access is being configured.</p></div><Link href="/onboarding" className={secondaryButton}>Set up your workspace</Link></section>:null}

      <DashboardStats counts={counts} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.7fr)]">
        <div className="space-y-6"><RecentInventory items={items}/><section className="panel"><div className="panel-heading"><div><h2 className="text-base font-semibold">Pending removals</h2><p className="mt-1 text-sm text-muted-foreground">{removals.count} unresolved marketplace tasks</p></div><Link href="/listings/removals" className="text-sm font-medium text-brand">View all tasks</Link></div><RemovalTaskList rows={removals.rows.slice(0,5)}/></section></div>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
          <MarketplaceSummary />
          <ActivityFeed items={items} />
        </div>
      </div>
    </div>
  );
}
