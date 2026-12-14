import { hasControlCharacter } from "./hasControlCharacter";
import { LABEL_NAME_MAX_LENGTH } from "../constants/LABEL_NAME_MAX_LENGTH";

/**
 * Normalize one user-typed label name against the server's own rules
 * (`labelNameSchema`: trimmed, 1-64 characters). Returns null when the name
 * cannot be sent, so the caller reports a reason instead of provoking a 400.
 */
export function normalizeLabelName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").trim();
  if (name === "") return null;
  if (name.length > LABEL_NAME_MAX_LENGTH) return null;
  // Control characters would not survive a round trip through the API's JSON
  // and history rendering, so they are rejected rather than silently mangled.
  if (hasControlCharacter(name)) return null;
  return name;
}
