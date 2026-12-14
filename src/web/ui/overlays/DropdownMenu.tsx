import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "../icons/Icon";
import { cn } from "../primitives/cn";
import { Kbd } from "../primitives/Kbd";
import { Popover, type PopoverAlign, type PopoverProps } from "./Popover";

export interface MenuItem {
  readonly kind?: "item";
  readonly label: ComponentChildren;
  readonly icon?: IconName;
  readonly shortcut?: string;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
}
export type MenuEntry = MenuItem | { readonly kind: "separator" } | { readonly kind: "label"; readonly label: string };

export interface DropdownMenuProps {
  trigger: PopoverProps["trigger"];
  items: readonly MenuEntry[];
  align?: PopoverAlign;
  width?: number;
}

export function DropdownMenu({ trigger, items, align = "end", width = 200 }: DropdownMenuProps) {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const menu = event.currentTarget as HTMLElement;
    const entries = [...menu.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])")];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? entries.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length;
    entries[next]?.focus();
  };
  return (
    <Popover trigger={trigger} align={align} width={width} role="menu" class="ui-menu">
      {(close) => (
        <div onKeyDown={onKeyDown}>
          {items.map((entry, index) => {
            if (entry.kind === "separator") return <div key={index} class="ui-menu-separator" role="separator" />;
            if (entry.kind === "label") return <div key={index} class="ui-menu-label">{entry.label}</div>;
            return (
              <button
                key={index}
                type="button"
                role="menuitem"
                class={cn("ui-menu-item", entry.destructive && "ui-menu-item-destructive")}
                aria-disabled={entry.disabled || undefined}
                tabIndex={-1}
                onClick={() => {
                  if (entry.disabled) return;
                  close();
                  entry.onSelect();
                }}
              >
                {entry.icon !== undefined ? <Icon name={entry.icon} size={15} /> : <span class="ui-menu-icon-spacer" />}
                <span class="ui-menu-item-label">{entry.label}</span>
                {entry.shortcut !== undefined ? <Kbd class="ui-menu-shortcut">{entry.shortcut}</Kbd> : null}
              </button>
            );
          })}
        </div>
      )}
    </Popover>
  );
}
