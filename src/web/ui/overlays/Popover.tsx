// Popover uses the HTML popover attribute (top layer, so it escapes table
// overflow and stacking contexts). Content is positioned with fixed
// coordinates from the trigger rect.
import type { ComponentChildren, JSX } from "preact";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { cn } from "../primitives/cn";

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
