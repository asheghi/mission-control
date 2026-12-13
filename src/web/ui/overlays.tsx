// Overlay primitives: Dialog, Sheet, Popover, DropdownMenu, Command.
//
// Platform first: Dialog/Sheet use <dialog>.showModal() (top layer, inert
// background, Escape, focus return) and Popover uses the HTML popover
// attribute (top layer, so it escapes table overflow and stacking contexts).
// Popover content is positioned with fixed coordinates from the trigger rect.
import type { ComponentChildren, JSX } from "preact";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "./icons";
import { Button, cn, Kbd } from "./primitives";

// ------------------------------------------------------------------ Dialog

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ComponentChildren;
  description?: ComponentChildren;
  children?: ComponentChildren;
  footer?: ComponentChildren;
  size?: "sm" | "md" | "lg" | "xl";
  /** "sheet" slides in from the right edge instead of centring. */
  variant?: "dialog" | "sheet";
  class?: string;
  /** Element to focus on open; defaults to the first focusable field. */
  initialFocus?: string;
  hideClose?: boolean;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  variant = "dialog",
  class: className,
  initialFocus,
  hideClose = false,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      dialog.showModal();
      const target = initialFocus !== undefined
        ? dialog.querySelector<HTMLElement>(initialFocus)
        : dialog.querySelector<HTMLElement>("[autofocus], input:not([type=hidden]), textarea, select");
      target?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocus]);

  // Escape fires `cancel`; route it through the controlled state.
  const onCancel = (event: Event): void => {
    event.preventDefault();
    onOpenChange(false);
  };
  // A click whose target is the <dialog> itself landed on the backdrop.
  const onPointerDown = (event: JSX.TargetedPointerEvent<HTMLDialogElement>): void => {
    if (event.target === event.currentTarget) onOpenChange(false);
  };

  return (
    <dialog
      ref={ref}
      class={cn("ui-dialog", `ui-dialog-${size}`, variant === "sheet" && "ui-sheet", className)}
      aria-labelledby={titleId}
      aria-describedby={description !== undefined ? descriptionId : undefined}
      onCancel={onCancel}
      onPointerDown={onPointerDown}
    >
      {open ? (
        <div class="ui-dialog-panel">
          <header class="ui-dialog-header">
            <h2 id={titleId} class="ui-dialog-title">{title}</h2>
            {description !== undefined ? <p id={descriptionId} class="ui-dialog-description">{description}</p> : null}
            {hideClose ? null : (
              <Button variant="ghost" size="icon-sm" class="ui-dialog-close" aria-label="Close" onClick={() => onOpenChange(false)}>
                <Icon name="x" size={16} />
              </Button>
            )}
          </header>
          <div class="ui-dialog-body">{children}</div>
          {footer !== undefined ? <footer class="ui-dialog-footer">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
}

/** An AlertDialog driven by a promise: `if (await confirm({...})) …`. */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, JSX.Element] {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...options, resolve })), []);
  const settle = (value: boolean): void => {
    state?.resolve(value);
    setState(null);
  };
  const element = (
    <Dialog
      open={state !== null}
      onOpenChange={(open) => { if (!open) settle(false); }}
      title={state?.title ?? ""}
      {...(state?.description !== undefined ? { description: state.description } : {})}
      size="sm"
      hideClose
      initialFocus="[data-confirm]"
      footer={
        <>
          <Button variant="outline" onClick={() => settle(false)}>Cancel</Button>
          <Button data-confirm variant={state?.destructive ? "destructive" : "default"} onClick={() => settle(true)}>
            {state?.confirmLabel ?? "Confirm"}
          </Button>
        </>
      }
    />
  );
  return [confirm, element];
}

// ----------------------------------------------------------------- Popover

export type PopoverAlign = "start" | "center" | "end";

export interface PopoverTriggerProps {
  ref: (element: HTMLElement | null) => void;
  onClick: (event: MouseEvent) => void;
  "aria-expanded": boolean;
  "aria-haspopup": "dialog" | "menu" | "listbox";
  "aria-controls": string;
}

export interface PopoverProps {
  trigger: (props: PopoverTriggerProps) => JSX.Element;
  children: ComponentChildren | ((close: () => void) => ComponentChildren);
  align?: PopoverAlign;
  side?: "bottom" | "top";
  width?: number | "trigger";
  role?: "dialog" | "menu" | "listbox";
  class?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const POPOVER_GAP = 4;
const VIEWPORT_MARGIN = 8;

export function Popover({ trigger, children, align = "start", side = "bottom", width, role = "dialog", class: className, open: controlledOpen, onOpenChange }: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = useCallback((next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }, [controlledOpen, onOpenChange]);
  const triggerRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const place = useCallback(() => {
    const anchor = triggerRef.current;
    const content = contentRef.current;
    if (anchor === null || content === null) return;
    const rect = anchor.getBoundingClientRect();
    if (width === "trigger") content.style.width = `${rect.width}px`;
    else if (typeof width === "number") content.style.width = `${width}px`;
    const box = content.getBoundingClientRect();
    let left = align === "start" ? rect.left : align === "end" ? rect.right - box.width : rect.left + rect.width / 2 - box.width / 2;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - box.width - VIEWPORT_MARGIN));
    const below = rect.bottom + POPOVER_GAP;
    const above = rect.top - POPOVER_GAP - box.height;
    const fitsBelow = below + box.height <= window.innerHeight - VIEWPORT_MARGIN;
    const top = side === "top" ? (above >= VIEWPORT_MARGIN ? above : below) : fitsBelow || above < VIEWPORT_MARGIN ? below : above;
    content.style.left = `${left}px`;
    content.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`;
  }, [align, side, width]);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (content === null) return;
    if (open) {
      if (!content.matches(":popover-open")) content.showPopover();
      place();
      const field = content.querySelector<HTMLElement>("[data-autofocus], input, [role=menuitem], [role=option]");
      field?.focus();
    } else if (content.matches(":popover-open")) {
      content.hidePopover();
    }
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node;
      if (contentRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    const reposition = () => place();
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, place, setOpen]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, [setOpen]);

  return (
    <>
      {trigger({
        ref: (element) => { triggerRef.current = element; },
        onClick: (event) => {
          event.stopPropagation();
          setOpen(!open);
        },
        "aria-expanded": open,
        "aria-haspopup": role,
        "aria-controls": id,
      })}
      <div ref={contentRef} id={id} popover="manual" role={role === "listbox" ? undefined : role} class={cn("ui-popover", className)}>
        {open ? (typeof children === "function" ? children(close) : children) : null}
      </div>
    </>
  );
}

// ------------------------------------------------------------ DropdownMenu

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

// ----------------------------------------------------------------- Command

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
            const value = (event.currentTarget as HTMLInputElement).value;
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
