import type { NextRequest } from "next/server";
import { ownedExportRecords, ownedExportPhotos, ExportAccessError } from "@/lib/assisted/server";
import { exportItem, parseSetup, prepareExport } from "@/lib/assisted/exports";
import { readBoundedText } from "@/lib/connectors/server/request";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const reply = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({ error: "Prepare exports from your Crosslisting workspace." }, 403);
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(await readBoundedText(request, 1200000));
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
  } catch { return reply({ error: "The export request is invalid or too large." }, 400); }
  try {
    const owned = await ownedExportRecords(input.ids);
    let setup, plan;
    try { setup = parseSetup(input.setup); plan = prepareExport(owned.records.map(exportItem), setup); }
    catch (error) { return reply({ error: error instanceof Error ? error.message : "Review the export settings." }, 400); }
    if (plan.issues.length) return reply({ error: "Resolve export validation before downloading.", issues: plan.issues }, 422);
    if (input.output === "validate") return reply({ warnings: plan.warnings, count: owned.records.length }, 200);
    if (input.output !== "csv" && input.output !== "photos") return reply({ error: "Choose CSV or ordered photos." }, 400);
    const photos = input.output === "photos";
    const bytes = photos ? await ownedExportPhotos(owned, setup) : new TextEncoder().encode(plan.csv);
    return new Response(new Blob([bytes.buffer as ArrayBuffer]), { headers: {
      "Content-Type": photos ? "application/zip" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${setup.provider}-${photos ? "ordered-photos.zip" : "listing-import.csv"}"`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    if (error instanceof ExportAccessError) return reply({ error: error.message }, error.status);
    return reply({ error: "Export could not be completed. Retry without changing inventory." }, 503);
  }
}
