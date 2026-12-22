import { exportFields, type ColumnMapping, type ExportSetup } from "./exports";

type TemplateIdentity = Pick<ExportSetup, "provider" | "mode" | "headerRow">;

export function mappingStorageKey(template: TemplateIdentity) {
  return `rackrelay-import-mapping-v1:${template.provider}:${template.mode}`;
}

export function readSavedMapping(value: string | null, headerRow: number, headers: string[]): ColumnMapping[] | undefined {
  if (!value || value.length > 64_000) return;
  try {
    const saved = JSON.parse(value);
    if (saved?.headerRow !== headerRow || !Array.isArray(saved.headers) || saved.headers.length !== headers.length
      || !headers.every((header, index) => saved.headers[index] === header)
      || !Array.isArray(saved.mappings) || saved.mappings.length !== headers.length) return;
    if (!saved.mappings.every((mapping: ColumnMapping | null) =>
      mapping && exportFields.includes(mapping.field) && typeof mapping.required === "boolean")) return;
    return saved.mappings.map(({ field, required }: ColumnMapping) => ({ field, required }));
  } catch { /* Ignore invalid or unavailable stored preferences. */ }
}
