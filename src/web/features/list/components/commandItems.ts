import type { ComponentChildren } from "preact";
import type { CommandItem } from "../../../ui/overlays/Command";

export function commandItems<T extends string | number>(
  close: () => void,
  entries: readonly { value: T; label: string; icon?: ComponentChildren; keywords?: string; group?: string }[],
  apply: (value: T, label: string) => void,
): CommandItem[] {
  return entries.map((entry) => ({
    id: String(entry.value),
    label: entry.label,
    ...(entry.icon !== undefined ? { icon: entry.icon } : {}),
    ...(entry.keywords !== undefined ? { keywords: entry.keywords } : {}),
    ...(entry.group !== undefined ? { group: entry.group } : {}),
    onSelect: () => { close(); apply(entry.value, entry.label); },
  }));
}
