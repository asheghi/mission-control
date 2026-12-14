import type { ComponentChildren } from "preact";
import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "../icons/Icon";
import { cn } from "../primitives/cn";

export interface CommandItem {
  readonly id: string;
  readonly label: string;
  /** Extra words that match the search but are not shown. */
  readonly keywords?: string;
  readonly group?: string;
  readonly icon?: ComponentChildren;
  readonly hint?: ComponentChildren;
  readonly selected?: boolean;
  readonly onSelect: () => void;
}

export interface CommandProps {
  items: readonly CommandItem[];
  placeholder?: string;
  emptyText?: string;
  /** Controlled query, for callers that fetch results remotely. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Skip local filtering (results are already filtered by the caller). */
  filter?: boolean;
  /** Rendered after the list, e.g. a "Create label" action. */
  footer?: (query: string) => ComponentChildren;
  class?: string;
  maxHeight?: number;
  autoFocus?: boolean;
}

function matches(item: CommandItem, query: string): boolean {
  if (query === "") return true;
  const haystack = `${item.label} ${item.keywords ?? ""}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}

/** cmdk-style searchable list with arrow-key navigation and Enter to select. */
export function Command({ items, placeholder = "Search…", emptyText = "No results.", query: controlledQuery, onQueryChange, filter = true, footer, class: className, maxHeight = 320, autoFocus = true }: CommandProps) {
  const [ownQuery, setOwnQuery] = useState("");
  const query = controlledQuery ?? ownQuery;
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const visible = useMemo(() => (filter ? items.filter((item) => matches(item, query.trim())) : items), [items, query, filter]);

  useEffect(() => setActive(0), [query, visible.length]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (visible.length === 0) return;
      setActive((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + visible.length) % visible.length);
    } else if (event.key === "Enter") {
      const item = visible[active];
      if (item === undefined) return;
      event.preventDefault();
      item.onSelect();
    }
  };

  let lastGroup: string | undefined;
  return (
    <div class={cn("ui-command", className)}>
      <div class="ui-command-input">
        <Icon name="search" size={15} />
        <input
          data-autofocus={autoFocus || undefined}
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={visible[active] !== undefined ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          onInput={(event) => {
            const value = event.currentTarget.value;
            if (controlledQuery === undefined) setOwnQuery(value);
            onQueryChange?.(value);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <div ref={listRef} id={listId} class="ui-command-list" role="listbox" style={`max-height:${maxHeight}px`}>
        {visible.length === 0 ? <div class="ui-command-empty">{emptyText}</div> : null}
        {visible.map((item, index) => {
          const header = item.group !== undefined && item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <div key={item.id}>
              {header !== null ? <div class="ui-command-group">{header}</div> : null}
              <div
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={index === active}
                class={cn("ui-command-item", index === active && "is-active")}
                onPointerMove={() => setActive(index)}
                onClick={() => item.onSelect()}
              >
                {item.icon !== undefined ? <span class="ui-command-item-icon">{item.icon}</span> : null}
                <span class="ui-command-item-label">{item.label}</span>
                {item.hint !== undefined ? <span class="ui-command-item-hint">{item.hint}</span> : null}
                {item.selected ? <Icon name="check" size={14} class="ui-command-check" /> : null}
              </div>
            </div>
          );
        })}
      </div>
      {footer !== undefined ? footer(query) : null}
    </div>
  );
}
