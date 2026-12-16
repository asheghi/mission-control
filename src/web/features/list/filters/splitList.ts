/** "todo, doing" → ["todo", "doing"]; "" → []. */
export function splitList(value: string): string[] {
  return value.split(",").map((part) => part.trim()).filter((part) => part !== "");
}
