import fs from "node:fs";
import type { TestCase } from "./types";

// ---------------------------------------------------------------------------
// Minimal RFC-4180 CSV parser (no external deps required)
// Handles: quoted fields, embedded newlines, doubled-quote escapes.
// ---------------------------------------------------------------------------

function parseCSV(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  while (i < content.length) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        // Peek ahead: doubled quote = escaped quote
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

    // Not inside quotes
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

  // Last field / row
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Parse a Python-style list string into a string array
// e.g. "['T1003.006', 'T1059']" → ["T1003.006", "T1059"]
//      "['Sysmon EventID 1']"   → ["Sysmon EventID 1"]
// ---------------------------------------------------------------------------
function parsePythonList(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    // Single bare value
    return trimmed ? [trimmed] : [];
  }
  const inner = trimmed.slice(1, -1);
  const items: string[] = [];
  // Extract items inside single or double quotes
  const re = /['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(inner)) !== null) {
    items.push(match[1].trim());
  }
  return items;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Loads and parses the rules_test.csv file into an array of TestCase objects.
 * @param csvPath Absolute or relative path to the CSV file.
 */
export function loadTestCases(csvPath: string): TestCase[] {
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found: ${csvPath}`);
  }

  const raw = fs.readFileSync(csvPath, "utf-8");
  const [headerRow, ...dataRows] = parseCSV(raw);

  if (!headerRow) throw new Error("CSV appears to be empty");

  // Build a column index map (lowercase, trimmed)
  const colIndex: Record<string, number> = {};
  headerRow.forEach((h, i) => {
    colIndex[h.toLowerCase().trim()] = i;
  });

  const required = [
    "data_source",
    "technique_name",
    "techniques",
    "detection_name",
    "date",
    "rule",
    "source",
    "sourcetype",
  ];
  for (const col of required) {
    if (colIndex[col] === undefined) {
      throw new Error(`Missing expected column "${col}" in CSV header`);
    }
  }

  const cases: TestCase[] = [];

  dataRows.forEach((row, rowIdx) => {
    // Skip empty rows
    if (row.every((c) => c.trim() === "")) return;

    const get = (col: string) => (row[colIndex[col]] ?? "").trim();

    cases.push({
      id: rowIdx + 1,
      name: get("detection_name"),
      techniqueName: get("technique_name"),
      dataSources: parsePythonList(get("data_source")),
      techniques: parsePythonList(get("techniques")),
      rule: get("rule"),
      source: get("source"),
      sourcetype: get("sourcetype"),
      date: get("date"),
    });
  });

  return cases;
}
