import type { MentionTrigger } from "../types";

export function mentionTrigger(text: string, caret: number): MentionTrigger | null {
  const safeCaret = Math.min(Math.max(Number.isSafeInteger(caret) ? caret : 0, 0), text.length);
  const before = text.slice(0, safeCaret);
  const start = before.lastIndexOf("@");
  if (start < 0 || (start > 0 && !/\s/.test(before[start - 1] ?? ""))) return null;
  const query = before.slice(start + 1);
  if (/\s/.test(query)) return null;
  return { start, query };
}
