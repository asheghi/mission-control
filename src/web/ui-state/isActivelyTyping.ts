import type { TypingTarget } from "./types";

const TYPING_TAGS = ["INPUT", "TEXTAREA", "SELECT"];

/** True when the element is a field the user could be composing text in. */
export function isActivelyTyping(element: TypingTarget | null | undefined): boolean {
  if (element === null || element === undefined) return false;
  const tag = typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
  return TYPING_TAGS.includes(tag);
}
