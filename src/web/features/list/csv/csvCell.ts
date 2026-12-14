// CSV export for the All-work list. Pure: rows in, RFC 4180 text out.
//
// Two rules beyond plain quoting:
//  - RFC 4180: a cell containing a comma, quote, CR, or LF is wrapped in
//    double quotes, with inner quotes doubled; records end in CRLF.
//  - Formula injection (CWE-1236): a spreadsheet evaluates a cell that starts
//    with = + - @ (or a tab / CR, which some apps strip first) as a formula.
//    Titles and label names are user-controlled, so such a cell is prefixed
//    with a single quote, which spreadsheets show as literal text.
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "string" ? value : value.toString();
  // Numbers we produce ourselves (ids, priorities, estimates) are never
  // formulas; only user text is neutralised.
  if (typeof value === "string" && FORMULA_TRIGGER.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
