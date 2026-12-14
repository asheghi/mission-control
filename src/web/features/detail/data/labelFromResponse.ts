import type { DetailLabel } from "../types";
import { isRecord } from "./isRecord";
import { labelFromValue } from "./labelFromValue";

/**
 * Parse the single label a POST /api/labels create returns: `{ data: label }`.
 *
 * The id must come from this response. Synthesizing one (a counter, or
 * `MAX_SAFE_INTEGER - length` as a placeholder) produces a key that can never
 * be reconciled with a later authoritative read, so it would survive forever as
 * a phantom label. A create whose response cannot be parsed is treated as a
 * failure to create, never as a label with an invented id.
 */
export function labelFromResponse(response: unknown): DetailLabel | null {
  if (!isRecord(response)) return null;
  return labelFromValue(response.data);
}
