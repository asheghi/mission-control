import type { Database } from "bun:sqlite";
import { ValidationError } from "../../../domain/errors/ValidationError";
import type { ItemSort } from "../../../domain/sort/types";
import type { CursorPart } from "../../cursor";
import { decode } from "../../cursor/decode";
import { encodeCursor } from "../../cursor/encodeCursor";
import { numberPart } from "../../cursor/numberPart";
import type { SqlValue } from "../items";
import { itemSortExpression } from "./itemSortExpression";

const DEFAULT_SORT_TOKEN = "-updated";

function sortToken(sort: ItemSort): string {
  return `${sort.descending ? "-" : ""}${sort.field}`;
}

function keyPart(part: CursorPart | undefined): string | number {
  if (typeof part !== "string" && typeof part !== "number") throw new ValidationError("Invalid pagination cursor.");
  return part;
}

/**
 * Keyset pagination over any sort: ORDER BY (key, id) in one direction, with
 * a cursor of [sort, key, id]. The default `-updated` order keeps the older
 * two-part [updated_at, id] cursor, so cursors issued before sorting existed
 * stay valid. A cursor from a different sort is rejected, not misread.
 */
export const sortedPage = {
  orderSql(sort: ItemSort): string {
    const direction = sort.descending ? "DESC" : "ASC";
    return `ORDER BY ${itemSortExpression(sort)} ${direction}, items.id ${direction}`;
  },

  cursorCondition(sort: ItemSort, cursor: string): { readonly sql: string; readonly params: SqlValue[] } {
    const expression = itemSortExpression(sort);
    const op = sort.descending ? "<" : ">";
    const token = sortToken(sort);
    let key: string | number;
    let id: number;
    if (token === DEFAULT_SORT_TOKEN) {
      const parts = decode(cursor, 2);
      key = keyPart(parts[0]);
      id = numberPart(parts[1]);
    } else {
      const parts = decode(cursor, 3);
      if (parts[0] !== token) throw new ValidationError("The pagination cursor belongs to a different sort order.");
      key = keyPart(parts[1]);
      id = numberPart(parts[2]);
    }
    return { sql: `(${expression} ${op} ? OR (${expression} = ? AND items.id ${op} ?))`, params: [key, key, id] };
  },

  nextCursor(db: Database, sort: ItemSort, lastId: number): string {
    const row = db
      .query(`SELECT ${itemSortExpression(sort)} AS sort_key FROM items LEFT JOIN participants p ON p.id = items.assignee_id WHERE items.id = ?`)
      .get(lastId) as { sort_key: string | number } | null;
    if (row === null) throw new ValidationError("Invalid pagination cursor.");
    const token = sortToken(sort);
    return token === DEFAULT_SORT_TOKEN
      ? encodeCursor([row.sort_key, lastId])
      : encodeCursor([token, row.sort_key, lastId]);
  },
};
