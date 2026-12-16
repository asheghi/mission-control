import type { ComponentChildren } from "preact";
import { parseItemSort } from "../../../../domain/sort/parseItemSort";
import type { ItemSortField } from "../../../../domain/sort/types";
import { Icon } from "../../../ui/icons/Icon";
import { cn } from "../../../ui/primitives/cn";
import { nextSort } from "../columns/nextSort";

interface SortableHeaderProps {
  class: string;
  label: string;
  field: ItemSortField;
  firstDescending?: boolean;
  sort: string;
  onSort: (sort: string) => void;
  disabled?: boolean;
  /** Shown instead of the label text (e.g. the priority glyph); the label stays the accessible name. */
  children?: ComponentChildren;
}

/** A column header that cycles the list's server-side sort order. */
export function SortableHeader({ class: className, label, field, firstDescending = false, sort, onSort, disabled = false, children }: SortableHeaderProps) {
  const active = parseItemSort(sort === "" ? "-updated" : sort);
  const direction = active?.field === field ? (active.descending ? "descending" : "ascending") : undefined;
  return (
    <th scope="col" class={cn(className, "wl-sortable", direction !== undefined && "is-sorted")} aria-sort={direction ?? "none"} data-sort={field}>
      <button
        type="button"
        class="wl-sort"
        disabled={disabled}
        title={`Sort by ${label.toLowerCase()}`}
        onClick={() => onSort(nextSort(sort, field, firstDescending))}
      >
        {children ?? <span>{label}</span>}
        {children !== undefined ? <span class="sr-only">{label}</span> : null}
        <Icon name={direction === "ascending" ? "arrowUp" : direction === "descending" ? "arrowDown" : "chevronsUpDown"} size={12} class="wl-sort-icon" />
      </button>
    </th>
  );
}
