"use client";

import { useState } from "react";
import Link from "next/link";
import { primaryButton, secondaryButton } from "@/components/listing/form-fields";
import { assistedCapabilities, assistedMethod, type ImportMarketplace } from "@/lib/assisted/capabilities";
import { mappingStorageKey, readSavedMapping } from "@/lib/assisted/saved-mapping";
import { parseCsv, spreadsheetSafe } from "@/lib/assisted/csv";
import { exportFields, prepareExport, suggestMappings, type ExportItem, type ExportSetup, type ExportField } from "@/lib/assisted/exports";

const fieldLabels: Record<ExportField, string> = {
  blank: "Leave blank / finish on marketplace", title: "Marketplace title", description: "Marketplace description", price: "Marketplace price (USD)", sku: "SKU (stable fallback if empty)", brand: "Brand", size: "Size — verify allowed value", color: "Color — verify allowed value", material: "Material — verify allowed value", quantity: "Quantity", originalPrice: "Original retail price", draft: "Draft action / availability", category: "Verified marketplace category", custom: "Marketplace attribute / custom value", primaryPhoto: "Poshmark covershot filename (ZIP mode)", altPhoto: "Poshmark ordered Alt Image (ZIP mode)",
};
function emptySetup(provider: ImportMarketplace): ExportSetup {
  return { provider, template: "", headerRow: provider === "poshmark" ? 1 : 0, mappings: [], values: {}, eligible: false, reviewed: false, mode: "draft", liveAcknowledged: false };
}

export function AssistedExport({ items, initialProvider = "ebay", local }: {
  items: ExportItem[];
  initialProvider?: ImportMarketplace;
  local?: { photos: (setup: ExportSetup) => Promise<Blob> };
}) {
  const [setup, setSetup] = useState(() => emptySetup(initialProvider));
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const capability = assistedCapabilities[setup.provider];
  let templateRows: string[][] = [], plan: ReturnType<typeof prepareExport> | undefined, parseError = "";
  if (setup.template) try { templateRows = parseCsv(setup.template); plan = prepareExport(items, setup); } catch (error) { parseError = error instanceof Error ? error.message : "Review your template."; }
  const headers = templateRows[setup.headerRow] ?? [];
  const method = assistedMethod(setup.provider, { importEligible: setup.eligible, templateReady: !!plan && !plan.issues.length && !parseError });
  function update(patch: Partial<ExportSetup>) { setSetup(current => ({ ...current, reviewed: false, ...patch })); setMessage(""); }
  function chooseHeader(index: number, rows = templateRows, template = setup.template) {
    const columns = rows[index] ?? [];
    let remembered;
    try {
      remembered = readSavedMapping(localStorage.getItem(mappingStorageKey(setup)), index, columns);
    } catch { /* Browser storage can be disabled. */ }
    update({ template, headerRow: index, mappings: remembered ?? suggestMappings(setup.provider, columns), values: {} });
    if (remembered) setMessage("Saved column mapping applied. Review this template’s requirements before downloading.");
  }
  function saveMapping() {
    try {
      localStorage.setItem(mappingStorageKey(setup), JSON.stringify({
        headerRow: setup.headerRow,
        headers,
        mappings: setup.mappings,
      }));
      setMessage("Column mapping saved on this browser for matching templates.");
    } catch { setMessage("This browser did not allow template preferences to be saved."); }
  }
  function forgetMapping() {
    try {
      localStorage.removeItem(mappingStorageKey(setup));
      setMessage("Saved column mapping cleared.");
    } catch { setMessage("This browser did not allow template preferences to be cleared."); }
  }
  async function upload(file: File | undefined) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name) || file.size > 512 * 1024) { setMessage("Save the official template's import sheet as UTF-8 CSV (under 512 KB). Excel workbooks are not supported directly."); return; }
    try {
      const template = await file.text(), rows = parseCsv(template);
      chooseHeader(setup.provider === "poshmark" ? 1 : 0, rows, template);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Template could not be read."); }
  }
  async function download(output: "csv" | "photos") {
    if (!plan || plan.issues.length || parseError) return;
    setBusy(true); setMessage("");
    try {
      let blob: Blob;
      if (local) {
        blob = output === "csv" ? new Blob([plan.csv], {type:"text/csv;charset=utf-8"}) : await local.photos(setup);
      } else {
      const response = await fetch("/api/inventory/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: items.map(i => i.id), setup, output }) });
      if (!response.ok) {
        const result = await response.json();
        setMessage(result.issues?.map((i: { message: string }) => i.message).join(" ") || result.error || "Export failed. Review your selection."); return;
      }
      blob = await response.blob();
      }
      const url = URL.createObjectURL(blob), anchor = document.createElement("a");
      anchor.href = url; anchor.download = `${setup.provider}-${output === "photos" ? "ordered-photos.zip" : "listing-import.csv"}`; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Downloaded. Inventory and listing status are unchanged. Upload and review on the marketplace, then confirm publication on the item page only after it is live.");
    } catch (error) { setMessage(local && error instanceof Error ? error.message : "The download could not be completed. Your preparation is still here."); }
    finally { setBusy(false); }
  }
  return <div className="assisted-editor space-y-6">
    {message && <p role="status" className="sticky top-2 z-10 border border-border bg-surface p-3 text-sm text-brand">{message}</p>}
    <section className="panel space-y-4 p-5">
      <h2 className="text-base font-semibold">1. Choose an official import workflow</h2>
      <label className="block max-w-md space-y-2 text-sm font-medium">Marketplace<select className="control w-full" value={setup.provider} disabled={busy || !!local} onChange={e => { setSetup(emptySetup(e.target.value as ImportMarketplace)); setMessage(""); }}><option value="ebay">eBay</option><option value="depop">Depop</option><option value="poshmark">Poshmark</option></select></label>
      <p className="text-sm leading-6 text-muted-foreground">{capability.instructions}</p>
      <div className="flex flex-wrap gap-4 text-sm"><a href={capability.sellerUrl} target="_blank" rel="noreferrer" className="text-brand underline">Open seller upload page</a><a href={capability.documentation} target="_blank" rel="noreferrer" className="text-brand underline">Official template instructions</a></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-brand" checked={setup.eligible} onChange={e => update({ eligible: e.target.checked })} />My account has access: {capability.eligibility}.</label>
      {setup.provider === "poshmark" ? <><label className="block max-w-xl space-y-2 text-sm font-medium">Official template type<select className="control w-full" value={setup.mode} onChange={e => update({ mode: e.target.value as ExportSetup["mode"], liveAcknowledged: false, template: "", mappings: [], values: {} })}><option value="draft">Photos in an Online Cloud · Draft, add photos later</option><option value="photos-zip">Photos on Your Computer · CSV + photo ZIP, can publish</option></select></label>{setup.mode === "photos-zip" ? <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><input type="checkbox" className="mt-1 size-4 accent-brand" checked={setup.liveAcknowledged} onChange={e => update({ liveAcknowledged: e.target.checked })} />I understand this file uses For Sale and uploading it can publish immediately. I will check SKUs, all fields, eligibility and possible fees before uploading.</label> : <p className="text-sm text-muted-foreground">Image columns remain empty. After import, replace Poshmark&apos;s placeholder with your own covershot and ordered photos.</p>}</> : <p className="text-sm text-muted-foreground">Use the draft-creation template for your account&apos;s USD marketplace. Add private photos after import. Exporting does not upload anything.</p>}
    </section>
    <section className="panel space-y-4 p-5">
      <h2 className="text-base font-semibold">2. Upload and map your template</h2>
      <p className="text-sm leading-6 text-muted-foreground">Download a fresh template from your seller account. Save the import sheet as comma-separated CSV. Original header rows are retained; example/data rows are discarded. Required-field colors and taxonomy tabs are not carried by CSV: keep the original instructions open.</p>
      <label className="block space-y-2 text-sm font-medium">Official CSV template<input key={`${setup.provider}-${setup.mode}`} className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-2" type="file" accept=".csv,text/csv" disabled={busy} onChange={e => void upload(e.target.files?.[0])} /></label>
      {templateRows.length ? <label className="block max-w-xl space-y-2 text-sm font-medium">Column-header row<select className="control w-full" value={setup.headerRow} onChange={e => chooseHeader(Number(e.target.value))}>{templateRows.slice(0, 10).map((row, i) => <option key={i} value={i}>Row {i + 1}: {row.slice(0, 3).join(" · ").slice(0, 100)}</option>)}</select></label> : null}
      {headers.length > 0 && <div className="flex flex-wrap gap-3">
        <button type="button" className={secondaryButton} disabled={busy || Boolean(parseError)} onClick={saveMapping}>Save column mapping</button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={forgetMapping}>Forget saved mapping</button>
      </div>}
      {parseError ? <p role="alert" className="text-sm text-red-700">{parseError}</p> : null}
      {headers.length ? <div className="divide-y divide-border">{headers.map((header, index) => <div key={index} className="grid items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
        <label htmlFor={`column-${index}`} className="break-words text-sm font-medium">{index + 1}. {header}</label>
        <div className="min-w-0 space-y-2"><select id={`column-${index}`} className="control min-w-0 w-full" value={setup.mappings[index]?.field ?? "blank"} onChange={e => update({ mappings: setup.mappings.map((m, i) => i === index ? { ...m, field: e.target.value as ExportField } : m), reviewed: false })}>{exportFields.map(field => <option key={field} value={field}>{fieldLabels[field]}</option>)}</select>{["category","custom"].includes(setup.mappings[index]?.field)?<label className="block space-y-1 text-xs text-muted-foreground">Set {header} for all selected items (adjust individually below)<input className="control w-full" maxLength={5000} onChange={e=>update({values:Object.fromEntries(items.map(item=>[item.id,{...setup.values[item.id],[String(index)]:e.target.value}])),reviewed:false})}/></label>:null}</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={setup.mappings[index]?.required ?? false} onChange={e => update({ mappings: setup.mappings.map((m, i) => i === index ? { ...m, required: e.target.checked } : m), reviewed: false })} />Required</label>
      </div>)}</div> : null}
      {setup.provider === "depop" ? <p className="text-sm text-muted-foreground">Depop&apos;s account template is authoritative. Map its exact columns yourself; Rackrelay does not guess undocumented headers or category values.</p> : null}
    </section>
    <section className="panel space-y-4 p-5">
      <h2 className="text-base font-semibold">3. Review items and marketplace values</h2>
      <p className="text-sm leading-6 text-muted-foreground">Title, description and asking price use this marketplace&apos;s overrides. Supply category IDs, condition codes, shipping and other attributes from the official template&apos;s allowed values. No automatic category or currency conversion is performed.</p>
      <div className="divide-y divide-border">{items.map(item => <article key={item.id} className="space-y-3 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><Link className="text-sm font-semibold text-brand underline" href={`/inventory/${item.id}`}>{item.title}</Link><p className="mt-1 text-xs text-muted-foreground">{item.sku || "Stable item-based SKU will be used"} · {item.photoCount} ordered photos</p></div><Link href={`/inventory/${item.id}/edit`} className="text-sm text-brand underline">Edit marketplace overrides</Link></div>
        {setup.mappings.map((mapping, index) => ["category", "custom"].includes(mapping.field) ? <label key={index} className="block space-y-1 text-sm">{headers[index]}{mapping.required || mapping.field === "category" ? " *" : ""}<input className="control w-full" maxLength={5000} value={setup.values[item.id]?.[String(index)] ?? ""} onChange={e => update({ values: { ...setup.values, [item.id]: { ...setup.values[item.id], [String(index)]: e.target.value } }, reviewed: false })} /></label> : null)}
        <details className="text-sm"><summary>Preview exported row</summary><dl className="mt-2 grid gap-x-5 gap-y-2 text-xs sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">{headers.map((header, i) => <div key={i} className="contents"><dt className="break-words font-medium">{header}</dt><dd className="max-h-36 overflow-auto whitespace-pre-wrap break-words">{plan?.rows[items.indexOf(item)]?.[i] ? spreadsheetSafe(plan.rows[items.indexOf(item)][i]) : "Left blank"}</dd></div>)}</dl></details>
      </article>)}</div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-brand" checked={setup.reviewed} onChange={e => update({ reviewed: e.target.checked })} />I used this marketplace&apos;s official template, mapped all required columns, verified taxonomy/attribute values and confirmed that my template and prices are USD. I will complete photos, shipping, policies and remaining fields on the marketplace.</label>
    </section>
    <section className="panel space-y-4 p-5">
      <h2 className="text-base font-semibold">4. Download, upload and review externally</h2>
      <p className="text-sm font-medium">{method.method === "file-import" ? method.setupRequired ? "Import setup needs attention" : "Listing import ready for local download" : "Seller import access not confirmed — manual copy and photo preparation remains available on each item."}</p>
      {plan?.issues.length ? <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-medium">Resolve before export</p><ul className="mt-2 list-disc space-y-1 pl-5">{plan.issues.map((issue, index) => <li key={index}>{issue.itemId ? `${items.find(i => i.id === issue.itemId)?.title}: ` : ""}{issue.message}</li>)}</ul></div> : null}
      {plan?.warnings.map(warning => <p key={warning} className="text-sm leading-6 text-muted-foreground">{warning}</p>)}
      <div className="flex flex-wrap gap-3"><button type="button" className={primaryButton} disabled={busy || !plan || !!plan.issues.length || !!parseError} onClick={() => void download("csv")}>{busy ? "Preparing download…" : "Download listing file (.csv)"}</button><button type="button" className={secondaryButton} disabled={busy || !plan || !!plan.issues.length || !!parseError || !items.some(i => i.photoCount)} onClick={() => void download("photos")}>Download ordered photo ZIP</button><a href={capability.sellerUrl} target="_blank" rel="noreferrer" className={secondaryButton}>Open seller upload page</a></div>
      <p className="text-xs leading-5 text-muted-foreground">{setup.provider === "poshmark" && setup.mode === "photos-zip" ? "Upload CSV and the separate photos-only ZIP using Photos on Your Computer. Covershots use SKU-CS; other images use SKU-1, SKU-2, in order. JPEG/PNG only." : "The photo ZIP is for extracting and adding photos yourself. It is not a supported photo-import file for this workflow."} Archives are limited to 50 MB. Check existing external drafts/listings before importing a file again.</p>

      <p className="text-sm leading-6">After publication, return to each <Link href={local ? "/local#inventory" : "/inventory"} className="text-brand underline">inventory item</Link> to save its listing URL and personally confirm it is live. Opening a page or downloading a file never confirms publication.</p>
    </section>
  </div>;
}
