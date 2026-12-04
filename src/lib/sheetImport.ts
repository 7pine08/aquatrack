import Papa from "papaparse";
import { WaterParameter } from "@/src/data";

export type WaterFieldKey = keyof WaterParameter;

export type ColumnMapping = Record<WaterFieldKey, number | null>;

export type DateOrder = "MDY" | "DMY";

export interface ParsedSheetGrid {
  rows: string[][];
  delimiter: string;
  sourceName?: string;
}

export interface SkippedRow {
  rowNumber: number; // 1-based row number in the spreadsheet
  rawDate: string;
  reason: string;
}

export interface SheetImportResult {
  records: WaterParameter[];
  skipped: SkippedRow[];
  dateRange: { start: string; end: string } | null;
}

export const WATER_FIELD_META: {
  key: WaterFieldKey;
  label: string;
  required?: boolean;
}[] = [
  { key: "date", label: "Date", required: true },
  { key: "ph", label: "pH" },
  { key: "ammonia", label: "Ammonia" },
  { key: "nitrite", label: "Nitrite" },
  { key: "nitrate", label: "Nitrate" },
  { key: "notes", label: "Notes" },
];

const HEADER_ALIASES: Record<WaterFieldKey, string[]> = {
  date: [
    "date",
    "test date",
    "log date",
    "reading date",
    "sample date",
    "timestamp",
    "time",
    "day",
    "logged",
    "logged at",
    "tested",
    "tested on",
    "entry date",
  ],
  ph: ["ph", "ph level", "water ph", "ph reading", "acidity"],
  ammonia: [
    "ammonia",
    "ammonia level",
    "nh3",
    "nh4",
    "nh3 nh4",
    "nh3/nh4",
    "nh3+nh4",
    "tan",
  ],
  nitrite: ["nitrite", "nitrites", "nitrite level", "no2", "no2-"],
  nitrate: ["nitrate", "nitrates", "nitrate level", "no3", "no3-"],
  notes: [
    "notes",
    "note",
    "comments",
    "comment",
    "remarks",
    "observations",
    "observation",
    "memo",
    "details",
    "description",
    "log",
    "test kit",
    "kit",
  ],
};

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, "");
}

function normalizeHeaderToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // remove units like "(ppm)" or "(mg/L)"
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\b(ppm|mg\/l|mgl)\b/g, " ")
    .replace(/[_:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatIsoDate(year: number, month: number, day: number): string | null {
  if (!isValidCalendarDate(year, month, day)) return null;
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function expandTwoDigitYear(yearNum: number): number {
  if (yearNum >= 100) return yearNum;
  return yearNum >= 70 ? 1900 + yearNum : 2000 + yearNum;
}

/**
 * Normalizes Google Sheets / CSV / TSV date strings into AquaTrack's strict "yyyy-MM-dd" format.
 */
export function normalizeSheetDate(
  raw: string,
  dateOrder: DateOrder = "MDY"
): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip leading weekday prefix (e.g., "Mon, Dec 11, 2024" or "Wednesday, 12/11/2024")
  cleaned = cleaned.replace(
    /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)[,\s]+/i,
    ""
  );

  // Google Sheets / Excel serial date number (e.g., 45637 -> 2024-12-11)
  if (/^\d{5}(\.\d+)?$/.test(cleaned)) {
    const serial = Math.floor(Number(cleaned));
    if (serial >= 25569 && serial <= 73050) {
      // Excel/Sheets epoch: 1899-12-30
      const ms = Date.UTC(1899, 11, 30) + serial * 86400000;
      const dt = new Date(ms);
      return formatIsoDate(
        dt.getUTCFullYear(),
        dt.getUTCMonth() + 1,
        dt.getUTCDate()
      );
    }
  }

  // Strip trailing time component (e.g. "T14:30:00Z", " 14:30:00", " 2:30 PM", " at 10:00 AM")
  const datePart = cleaned
    .replace(/[T\s]+(?:at\s+)?\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:\s*(?:am|pm|z|[+-]\d{2}:?\d{2}))?$/i, "")
    .trim();

  // 1. ISO / YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = datePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    return formatIsoDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  // 2. Numeric M/D/Y or D/M/Y with /, -, or .
  const numericFull = datePart.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (numericFull) {
    const first = Number(numericFull[1]);
    const second = Number(numericFull[2]);
    const year = expandTwoDigitYear(Number(numericFull[3]));

    if (first > 12 && second <= 12) {
      return formatIsoDate(year, second, first);
    }
    if (second > 12 && first <= 12) {
      return formatIsoDate(year, first, second);
    }
    if (dateOrder === "DMY") {
      return formatIsoDate(year, second, first);
    }
    return formatIsoDate(year, first, second);
  }

  // 3. Numeric M/D or D/M without year (infer current year)
  const numericShort = datePart.match(/^(\d{1,2})[/.-](\d{1,2})$/);
  if (numericShort) {
    const first = Number(numericShort[1]);
    const second = Number(numericShort[2]);
    const currentYear = new Date().getFullYear();

    if (first > 12 && second <= 12) {
      return formatIsoDate(currentYear, second, first);
    }
    if (second > 12 && first <= 12) {
      return formatIsoDate(currentYear, first, second);
    }
    return dateOrder === "DMY"
      ? formatIsoDate(currentYear, second, first)
      : formatIsoDate(currentYear, first, second);
  }

  // 4. Month name first: "Dec 11, 2024", "December 11 2024", "Dec-11-24", "Dec 11"
  const monthFirst = datePart.match(
    /^([a-zA-Z]{3,9})\.?\s*[-/\s]\s*(\d{1,2})(?:st|nd|rd|th)?(?:(?:,\s*|\s+|[-/])(\d{2}|\d{4}))?$/
  );
  if (monthFirst) {
    const month = MONTH_MAP[monthFirst[1].toLowerCase()];
    if (month) {
      const day = Number(monthFirst[2]);
      const year = monthFirst[3]
        ? expandTwoDigitYear(Number(monthFirst[3]))
        : new Date().getFullYear();
      return formatIsoDate(year, month, day);
    }
  }

  // 5. Day first with month name: "11 Dec 2024", "11-Dec-24", "11 December, 2024", "11 Dec"
  const dayFirst = datePart.match(
    /^(\d{1,2})(?:st|nd|rd|th)?\s*[-/\s]\s*([a-zA-Z]{3,9})\.?(?:(?:,\s*|\s+|[-/])(\d{2}|\d{4}))?$/
  );
  if (dayFirst) {
    const month = MONTH_MAP[dayFirst[2].toLowerCase()];
    if (month) {
      const day = Number(dayFirst[1]);
      const year = dayFirst[3]
        ? expandTwoDigitYear(Number(dayFirst[3]))
        : new Date().getFullYear();
      return formatIsoDate(year, month, day);
    }
  }

  return null;
}

/**
 * Parses pasted or uploaded Google Sheets text (TSV, CSV, or semicolon-delimited) into a clean 2D grid.
 */
export function parseSheetText(
  rawText: string,
  sourceName?: string
): ParsedSheetGrid {
  const text = stripBom(rawText).trim();
  if (!text) {
    return { rows: [], delimiter: ",", sourceName };
  }

  // Prioritize tab delimiter when the text looks copied directly from Google Sheets.
  // This prevents commas inside the Notes column from breaking tab-separated rows.
  const sampleLines = text.split(/\r?\n/).slice(0, 10);
  const linesWithTabs = sampleLines.filter((line) => line.includes("\t")).length;
  const forcedDelimiter =
    linesWithTabs >= Math.max(1, Math.ceil(sampleLines.length / 2))
      ? "\t"
      : undefined;

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: "greedy",
    delimiter: forcedDelimiter,
    delimitersToGuess: ["\t", ",", ";", "|"],
  });

  const maxCols = parsed.data.reduce(
    (max, row) => Math.max(max, Array.isArray(row) ? row.length : 0),
    0
  );

  const normalizedRows = parsed.data
    .filter((row): row is string[] => Array.isArray(row))
    .map((row) => {
      const cells = row.map((cell) =>
        typeof cell === "string" ? cell.trim() : String(cell ?? "").trim()
      );
      while (cells.length < maxCols) {
        cells.push("");
      }
      return cells;
    })
    .filter((row) => row.some((cell) => cell !== ""));

  return {
    rows: normalizedRows,
    delimiter: forcedDelimiter ?? parsed.meta.delimiter ?? ",",
    sourceName,
  };
}

export async function parseSheetFile(file: File): Promise<ParsedSheetGrid> {
  const text = await file.text();
  return parseSheetText(text, file.name);
}

/**
 * Heuristically determines whether row 0 is a header row or already a water log data row.
 */
export function detectHeaderRow(rows: string[][]): boolean {
  if (rows.length === 0) return true;
  const firstRow = rows[0];

  let headerMatches = 0;
  let dataLikeCells = 0;

  for (const cell of firstRow) {
    const token = normalizeHeaderToken(cell);
    if (!token) continue;

    const matchesKnownHeader = Object.values(HEADER_ALIASES).some((aliases) =>
      aliases.some((alias) => token === alias || token.includes(alias))
    );
    if (matchesKnownHeader) {
      headerMatches++;
      continue;
    }

    if (normalizeSheetDate(cell) !== null) {
      dataLikeCells += 2;
    } else if (/^[<>~]?\d+(\.\d+)?(\s*[-–]\s*\d+(\.\d+)?)?(\s*ppm)?$/i.test(cell.trim())) {
      dataLikeCells++;
    }
  }

  if (headerMatches >= 2) return true;
  if (headerMatches === 1 && dataLikeCells === 0) return true;
  if (dataLikeCells > 0) return false;
  return rows.length > 1;
}

/**
 * Automatically maps sheet columns to AquaTrack's WaterParameter fields.
 */
export function autoMapColumns(
  rows: string[][],
  hasHeader: boolean
): ColumnMapping {
  const mapping: ColumnMapping = {
    date: null,
    ph: null,
    ammonia: null,
    nitrite: null,
    nitrate: null,
    notes: null,
  };

  if (rows.length === 0) return mapping;

  const colCount = rows[0].length;
  const usedCols = new Set<number>();

  if (hasHeader) {
    const headers = rows[0].map(normalizeHeaderToken);

    // Pass 1: exact alias matches
    for (const { key } of WATER_FIELD_META) {
      const aliases = HEADER_ALIASES[key];
      const exactIdx = headers.findIndex(
        (h, idx) => !usedCols.has(idx) && aliases.includes(h)
      );
      if (exactIdx !== -1) {
        mapping[key] = exactIdx;
        usedCols.add(exactIdx);
      }
    }

    // Pass 2: substring matches (e.g. "API Nitrite", "High Range pH")
    for (const { key } of WATER_FIELD_META) {
      if (mapping[key] !== null) continue;
      const aliases = HEADER_ALIASES[key];
      const partialIdx = headers.findIndex(
        (h, idx) =>
          !usedCols.has(idx) &&
          h.length > 0 &&
          aliases.some((alias) => {
            if (alias === "ph") {
              return /\bph\b/.test(h);
            }
            return h.includes(alias);
          })
      );
      if (partialIdx !== -1) {
        mapping[key] = partialIdx;
        usedCols.add(partialIdx);
      }
    }
  }

  // Fallback for headerless sheets or unmatched Date column: find first date-like column
  const dataRows = hasHeader ? rows.slice(1, 11) : rows.slice(0, 10);
  if (mapping.date === null && dataRows.length > 0) {
    let bestCol = -1;
    let bestScore = 0;
    for (let col = 0; col < colCount; col++) {
      if (usedCols.has(col)) continue;
      let score = 0;
      for (const row of dataRows) {
        if (normalizeSheetDate(row[col] ?? "") !== null) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCol = col;
      }
    }
    if (bestCol !== -1) {
      mapping.date = bestCol;
      usedCols.add(bestCol);
    }
  }

  // If there is no header row, apply AquaTrack's canonical column order to remaining columns
  if (!hasHeader) {
    const orderedKeys: WaterFieldKey[] = [
      "date",
      "ph",
      "ammonia",
      "nitrite",
      "nitrate",
      "notes",
    ];
    let nextCol = 0;
    for (const key of orderedKeys) {
      if (mapping[key] !== null) continue;
      while (usedCols.has(nextCol) && nextCol < colCount) {
        nextCol++;
      }
      if (nextCol < colCount) {
        mapping[key] = nextCol;
        usedCols.add(nextCol);
        nextCol++;
      }
    }
  }

  return mapping;
}

/**
 * Detects whether slash/dash numeric dates are present and whether DD/MM is strongly indicated.
 */
export function analyzeDateColumn(
  rows: string[][],
  dateCol: number | null,
  hasHeader: boolean
): { hasSlashOrDashNumeric: boolean; suggestedOrder: DateOrder } {
  if (dateCol === null) {
    return { hasSlashOrDashNumeric: false, suggestedOrder: "MDY" };
  }

  const dataRows = hasHeader ? rows.slice(1) : rows;
  let hasSlashOrDashNumeric = false;
  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (const row of dataRows) {
    const raw = (row[dateCol] ?? "").trim();
    const cleaned = raw.replace(/[T\s]+.*$/, "");
    const m = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2}|\d{4}))?$/);
    if (!m) continue;
    hasSlashOrDashNumeric = true;
    const first = Number(m[1]);
    const second = Number(m[2]);
    if (first > 12 && second <= 12) dmyEvidence++;
    if (second > 12 && first <= 12) mdyEvidence++;
  }

  return {
    hasSlashOrDashNumeric,
    suggestedOrder: dmyEvidence > mdyEvidence ? "DMY" : "MDY",
  };
}

export function cleanParameterValue(raw: string): string {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  // Treat standalone dash placeholders as empty so parseValue doesn't return NaN
  if (/^[-–—]+$/.test(trimmed)) return "";
  // Normalize unicode dashes in ranges (e.g. "0–10" -> "0-10", "8.2–8.4" -> "8.2-8.4")
  return trimmed.replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2");
}

export function cleanNotesValue(raw: string): string {
  return raw
    .replace(/\r\n/g, " ")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildWaterParameters(
  rows: string[][],
  options: {
    hasHeader: boolean;
    mapping: ColumnMapping;
    dateOrder: DateOrder;
  }
): SheetImportResult {
  const { hasHeader, mapping, dateOrder } = options;
  const startIdx = hasHeader ? 1 : 0;

  const indexedRecords: { record: WaterParameter; order: number }[] = [];
  const skipped: SkippedRow[] = [];

  if (mapping.date === null) {
    return { records: [], skipped, dateRange: null };
  }

  for (let i = startIdx; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;

    const rawDate = row[mapping.date] ?? "";
    const ph = mapping.ph !== null ? cleanParameterValue(row[mapping.ph] ?? "") : "";
    const ammonia =
      mapping.ammonia !== null ? cleanParameterValue(row[mapping.ammonia] ?? "") : "";
    const nitrite =
      mapping.nitrite !== null ? cleanParameterValue(row[mapping.nitrite] ?? "") : "";
    const nitrate =
      mapping.nitrate !== null ? cleanParameterValue(row[mapping.nitrate] ?? "") : "";
    const notes =
      mapping.notes !== null ? cleanNotesValue(row[mapping.notes] ?? "") : "";

    // Ignore completely blank mapped rows
    if (!rawDate.trim() && !ph && !ammonia && !nitrite && !nitrate && !notes) {
      continue;
    }

    const normalizedDate = normalizeSheetDate(rawDate, dateOrder);
    if (!normalizedDate) {
      skipped.push({
        rowNumber,
        rawDate: rawDate.trim() || "(empty)",
        reason: rawDate.trim()
          ? `Unrecognized date "${rawDate.trim()}"`
          : "Missing date value",
      });
      continue;
    }

    indexedRecords.push({
      order: i,
      record: {
        date: normalizedDate,
        ph,
        ammonia,
        nitrite,
        nitrate,
        notes,
      },
    });
  }

  // Chronological ascending sort (stable for multiple readings on the same date)
  indexedRecords.sort((a, b) => {
    const cmp = a.record.date.localeCompare(b.record.date);
    return cmp !== 0 ? cmp : a.order - b.order;
  });

  const records = indexedRecords.map((item) => item.record);
  const dateRange =
    records.length > 0
      ? { start: records[0].date, end: records[records.length - 1].date }
      : null;

  return { records, skipped, dateRange };
}

function readingSignature(r: WaterParameter): string {
  return [
    r.date.trim(),
    r.ph.trim().toLowerCase(),
    r.ammonia.trim().toLowerCase(),
    r.nitrite.trim().toLowerCase(),
    r.nitrate.trim().toLowerCase(),
    r.notes.trim().toLowerCase(),
  ].join("\u001F");
}

export function mergeWaterParameters(
  existing: WaterParameter[],
  incoming: WaterParameter[],
  mode: "append" | "replace",
  skipDuplicates: boolean
): {
  data: WaterParameter[];
  addedCount: number;
  duplicateCount: number;
} {
  if (mode === "replace") {
    const sorted = incoming
      .map((record, idx) => ({ record, idx }))
      .sort((a, b) => {
        const cmp = a.record.date.localeCompare(b.record.date);
        return cmp !== 0 ? cmp : a.idx - b.idx;
      })
      .map((item) => item.record);

    return {
      data: sorted,
      addedCount: sorted.length,
      duplicateCount: 0,
    };
  }

  const existingSigs = new Set(existing.map(readingSignature));
  const toAdd: WaterParameter[] = [];
  let duplicateCount = 0;

  for (const row of incoming) {
    const sig = readingSignature(row);
    if (skipDuplicates && existingSigs.has(sig)) {
      duplicateCount++;
      continue;
    }
    toAdd.push(row);
    if (skipDuplicates) {
      existingSigs.add(sig);
    }
  }

  const combined = [...existing, ...toAdd]
    .map((record, idx) => ({ record, idx }))
    .sort((a, b) => {
      const cmp = a.record.date.localeCompare(b.record.date);
      return cmp !== 0 ? cmp : a.idx - b.idx;
    })
    .map((item) => item.record);

  return {
    data: combined,
    addedCount: toAdd.length,
    duplicateCount,
  };
}

export function getColumnLabels(rows: string[][], hasHeader: boolean): string[] {
  if (rows.length === 0) return [];
  const colCount = rows[0].length;
  const labels: string[] = [];

  for (let i = 0; i < colCount; i++) {
    const colLetter = indexToSpreadsheetCol(i);
    if (hasHeader && rows[0][i]) {
      labels.push(`${colLetter}: ${rows[0][i]}`);
    } else {
      const sample = rows[0][i];
      labels.push(
        sample
          ? `Column ${colLetter} (e.g. "${sample.slice(0, 20)}${sample.length > 20 ? "…" : ""}")`
          : `Column ${colLetter}`
      );
    }
  }

  return labels;
}

function indexToSpreadsheetCol(index: number): string {
  let n = index;
  let result = "";
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function inferAquariumNameFromFilename(filename: string): string {
  return filename
    .replace(/\.(csv|tsv|txt)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function createSampleCsvContent(): string {
  return [
    "Date,pH,Ammonia,Nitrite,Nitrate,Notes",
    '2025-11-04,>8.4,0,0,20 ppm,"Master Test Kit, 25% water change"',
    '2025-11-10,8.2-8.4,0,0,10-20,"9-in-1 strip"',
    '2025-11-18,8.2,0,0,10,"Added Seachem Flourish"',
  ].join("\n");
}
