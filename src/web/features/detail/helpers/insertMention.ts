import type { MentionTrigger } from "../types";

export function insertMention(text: string, caret: number, trigger: MentionTrigger, name: string): { value: string; caret: number } {
  const safeCaret = Math.min(Math.max(caret, trigger.start + 1), text.length);
  const insertion = `@${name} `;
  return {
    value: `${text.slice(0, trigger.start)}${insertion}${text.slice(safeCaret)}`,
    caret: trigger.start + insertion.length,
  };
}
