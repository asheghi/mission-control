// CSV export for the All-work list. Pure: rows in, RFC 4180 text out.
//
// Two rules beyond plain quoting:
//  - RFC 4180: a cell containing a comma, quote, CR, or LF is wrapped in
//    double quotes, with inner quotes doubled; records end in CRLF.
//  - Formula injection (CWE-1236): a spreadsheet evaluates a cell that starts
//    with = + - @ (or a tab / CR, which some apps strip first) as a formula.
//    Titles and label names are user-controlled, so such a cell is prefixed
//    with a single quote, which spreadsheets show as literal text.
import type { TableItem } from "./types";

export const CSV_COLUMNS = [
  "id", "title", "type", "status", "priority", "assignee", "labels", "due", "estimate", "created", "updated", "closed",
] as const;

export const CSV_EXPORT_CAP = 2000;

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Numbers we produce ourselves (ids, priorities, estimates) are never
  // formulas; only user text is neutralised.
  if (typeof value === "string" && FORMULA_TRIGGER.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvRow(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(",");
}

export function itemToCsvCells(item: TableItem): (string | number | null)[] {
  return [
    item.id,
    item.title,
    item.type,
    item.status,
    `P${item.priority}`,
    item.assignee?.name ?? null,
    item.labels.map((label) => label.name).join("; "),
    item.dueDate,
    item.estimate,
    item.createdAt,
    item.updatedAt,
    item.closedAt,
  ];
}

/** A complete CSV document: header plus one record per item, CRLF-terminated. */
export function buildCsv(items: readonly TableItem[]): string {
  const lines = [csvRow(CSV_COLUMNS), ...items.map((item) => csvRow(itemToCsvCells(item)))];
  return `${lines.join("\r\n")}\r\n`;
}

export function csvFilename(today: string): string {
  return `workboard-${today}.csv`;
}
