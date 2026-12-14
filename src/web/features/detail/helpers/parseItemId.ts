/**
 * Parse a user-typed item id, or null when it cannot be sent.
 *
 * The id controls are text inputs with `inputMode="numeric"` rather than
 * `type="number"`, so the value is whatever the user typed: leading zeros,
 * `1.5`, `1e3`, `-1`, `0`, a Unicode digit, and an empty string all have to be
 * refused here. `Number.isSafeInteger` alone would accept `1e3`, `1.0`, and
 * `0x10`; the pattern alone would accept an id past `Number.MAX_SAFE_INTEGER`.
 * Both are required, and a valid id is positive — the API has no id 0.
 */
export function parseItemId(raw: string | null | undefined): number | null {
  const value = (raw ?? "").trim();
  if (!ITEM_ID_PATTERN.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Positive-integer text, as every item-id input in the view accepts it. */
const ITEM_ID_PATTERN = /^[1-9]\d*$/;
