import type { ComponentChildren } from "preact";
import { cn } from "./cn";

export interface TabItem<T extends string> {
  readonly value: T;
  readonly label: ComponentChildren;
  readonly count?: number;
}

export interface TabsListProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  idPrefix?: string;
  class?: string;
}

/** shadcn TabsList/TabsTrigger with roving arrow-key focus. */
export function TabsList<T extends string>({ items, value, onChange, label, idPrefix = "tab", class: className }: TabsListProps<T>) {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = items.findIndex((item) => item.value === value);
    const next = items[(index + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length];
    if (next === undefined) return;
    onChange(next.value);
    const target = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-value="${next.value}"]`);
    target?.focus();
  };
  return (
    <div class={cn("ui-tabs-list", className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          id={`${idPrefix}-${index}`}
          data-value={item.value}
          aria-selected={item.value === value}
          tabIndex={item.value === value ? 0 : -1}
          class="ui-tabs-trigger"
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count !== undefined ? <span class="ui-tabs-count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
