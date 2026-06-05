/**
 * dataset-loaders.ts
 * ------------------
 * Loaders for the three supported dataset formats:
 *   - CSV  (rules_test.csv)
 *   - JSONL (cti_rules_dataset.jsonl)
 *   - XLSX  (sigma_to_splunk_dataset.xlsx, optimization_dataset.xlsx)
 *
 * Each loader returns Record<string, string>[] keyed by column name (exact
 * header text). The per-agent runners are responsible for picking out the
 * fields they need.
 */

import fs from "node:fs";
import ExcelJS from "exceljs";

// ---------------------------------------------------------------------------
// CSV — RFC-4180 (quoted fields, embedded newlines, doubled quotes)
// ---------------------------------------------------------------------------

function parseCSVRaw(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  while (i < content.length) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      i++;
      continue;
    }
    if (ch === "\r" && content[i + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 2;
      continue;
    }
    if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function parseCsv(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, "utf-8");
  const [header, ...dataRows] = parseCSVRaw(raw);
  if (!header) throw new Error(`CSV is empty: ${filePath}`);

  const records: Record<string, string>[] = [];
  for (const row of dataRows) {
    if (row.every((c) => c.trim() === "")) continue;
    const rec: Record<string, string> = {};
    header.forEach((col, i) => {
      rec[col] = (row[i] ?? "").trim();
    });
    records.push(rec);
  }
  return records;
}

/**
 * Parses a Python-style list string into a string array.
 * e.g. "['T1003.006', 'T1059']" → ["T1003.006", "T1059"]
 */
export function parsePythonList(raw: string): string[] {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return [];
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    return [trimmed];
  }
  const inner = trimmed.slice(1, -1);
  const items: string[] = [];
  const re = /['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(inner)) !== null) {
    items.push(m[1].trim());
  }
  return items;
}

// ---------------------------------------------------------------------------
// JSONL — line-by-line read, optional maxRows cap to avoid loading 57MB+
// ---------------------------------------------------------------------------

export function parseJsonl(
  filePath: string,
  maxRows?: number
): Record<string, unknown>[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`JSONL file not found: ${filePath}`);
  }
  const out: Record<string, unknown>[] = [];
  const raw = fs.readFileSync(filePath, "utf-8");
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      out.push(JSON.parse(trimmed));
    } catch {
      // skip malformed line
    }
    if (maxRows !== undefined && out.length >= maxRows) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// XLSX — ExcelJS (replaces SheetJS/xlsx which has unpatched CVEs)
// ---------------------------------------------------------------------------

export async function parseXlsx(
  filePath: string,
  sheet?: string
): Promise<Record<string, string>[]> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`XLSX file not found: ${filePath}`);
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);

  const ws = sheet ? wb.getWorksheet(sheet) : wb.getWorksheet(1);
  if (!ws) throw new Error(`Sheet "${sheet ?? 1}" not found in ${filePath}`);

  const headers: string[] = [];
  const rows: Record<string, string>[] = [];

  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell({ includeEmpty: true }, (cell) => {
        headers.push(cell.value == null ? "" : String(cell.value));
      });
      return;
    }
    const rec: Record<string, string> = {};
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const header = headers[colNumber - 1] ?? "";
      if (header) rec[header] = cell.value == null ? "" : String(cell.value);
    });
    // Fill empty columns not visited by eachCell
    for (const h of headers) {
      if (!(h in rec)) rec[h] = "";
    }
    rows.push(rec);
  });

  return rows;
}
