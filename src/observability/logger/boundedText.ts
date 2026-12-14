import { replaceControl } from "../replaceControl";
export function boundedText(value: string, maximum: number, fallback: string): string {
  const cleaned = replaceControl(value, "");
  return cleaned.length === 0 ? fallback : cleaned.slice(0, maximum);
}
