const MAX_TEMPLATE_BYTES = 512 * 1024;

// RFC 4180 comma-separated UTF-8, including quoted multiline cells. XLSX/TSV
// must be saved as CSV by the seller; never silently reinterpret a workbook.
export function parseCsv(text: string): string[][] {
  if (new TextEncoder().encode(text).length > MAX_TEMPLATE_BYTES || text.includes("\0")) throw new Error("Use a UTF-8 CSV template under 512 KB.");
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false, closed = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else cell += c;
    } else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell); cell = ""; closed = false;
      if (c !== ",") { rows.push(row); row = []; if (c === "\r" && text[i + 1] === "\n") i++; }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else { if (closed || c === '"') throw new Error("Malformed CSV. Save the official import sheet as comma-separated CSV."); cell += c; }
    if (row.length > 150 || rows.length > 1000 || cell.length > 50000) throw new Error("This template is too large.");
  }
  if (quoted) throw new Error("Unclosed quote in CSV template.");
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  if (!rows.length || rows.some(r => r.length > 150)) throw new Error("The CSV template is empty or too wide.");
  return rows;
}

export function spreadsheetSafe(value: string): string {
  // Quotes alone do not stop formula execution, including whitespace bypasses.
  const first = Array.from(value).find(c => c.charCodeAt(0) > 32 && c.charCodeAt(0) !== 127 && !/\s/u.test(c) && c !== "\uFEFF");
  return first && "=+-@".includes(first) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
}
export function writeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(row => row.map(value => `"${spreadsheetSafe(value).replaceAll('"', '""')}"`).join(",")).join("\r\n") + "\r\n";
}
