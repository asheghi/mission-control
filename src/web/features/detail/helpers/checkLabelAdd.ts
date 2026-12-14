import { LABEL_NAME_MAX_LENGTH } from "../constants/LABEL_NAME_MAX_LENGTH";
import { LABEL_SET_MAX } from "../constants/LABEL_SET_MAX";
import type { LabelAddCheck } from "../helpers";
import { normalizeLabelName } from "./normalizeLabelName";

/**
 * Validate adding `raw` to `selected`. Enforces the server's trimmed 1-64
 * character name limit, rejects a duplicate, and refuses to exceed the 20-label
 * array bound the item schemas enforce — each with a specific reason, because
 * "Label changes could not be saved" after a round trip tells the user nothing.
 */
export function checkLabelAdd(raw: string | null | undefined, selected: readonly string[]): LabelAddCheck {
  const name = normalizeLabelName(raw);
  if (name === null) {
    return { ok: false, reason: (raw ?? "").trim() === ""
      ? "Enter a label name."
      : `Label names must be 1-${LABEL_NAME_MAX_LENGTH} characters.` };
  }
  if (selected.includes(name)) return { ok: false, reason: `Already labelled ${name}.` };
  if (selected.length >= LABEL_SET_MAX) {
    return { ok: false, reason: `An item can have at most ${LABEL_SET_MAX} labels.` };
  }
  return { ok: true, name };
}
