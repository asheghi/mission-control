import type { TableItem } from "../types";
import { CSV_COLUMNS } from "./CSV_COLUMNS";
import { csvRow } from "./csvRow";
import { itemToCsvCells } from "./itemToCsvCells";

/** A complete CSV document: header plus one record per item, CRLF-terminated. */
export function buildCsv(items: readonly TableItem[]): string {
  const lines = [csvRow(CSV_COLUMNS), ...items.map((item) => csvRow(itemToCsvCells(item)))];
  return `${lines.join("\r\n")}\r\n`;
}
