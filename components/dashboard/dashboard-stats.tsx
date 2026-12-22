import type { getDashboardCounts } from "@/lib/inventory/queries";

const valueStyles = {
  neutral: "text-foreground",
  success: "text-emerald-700",
  warning: "text-amber-700",
};

export function DashboardStats({ counts }: { counts: Awaited<ReturnType<typeof getDashboardCounts>> }) {
  const dashboardMetrics: { label: string; value: number; detail: string; tone: keyof typeof valueStyles }[] = [
    { label: "Active items", value: counts.active, detail: "Master items marked active", tone: "neutral" },
    { label: "Draft listings", value: counts.draftListings, detail: "Draft or ready, awaiting publication", tone: "neutral" },
    { label: "Sold items", value: counts.sold, detail: "Master items marked sold", tone: "success" },
    { label: "Listings needing attention", value: counts.attention, detail: "Errors, missing information, or delisting work", tone: "warning" },
  ];
  return (
    <section aria-label="Inventory overview" className="metric-strip">
      {dashboardMetrics.map((metric) => (
        <article
          key={metric.label}
          className="metric"
        >
          <p className="metric-label">
            {metric.label}
          </p>
          <p
            className={`metric-value ${valueStyles[metric.tone]}`}
          >
            {metric.value}
          </p>
          <p className="metric-detail">{metric.detail}</p>
        </article>
      ))}
    </section>
  );
}
