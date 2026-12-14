// Dialog and Sheet use <dialog>.showModal() (top layer, inert background,
// Escape, focus return), so the platform does the modal work.
import type { ComponentChildren, TargetedPointerEvent } from "preact";
import { useId, useLayoutEffect, useRef } from "preact/hooks";
import { Icon } from "../icons/Icon";
import { Button } from "../primitives/Button";
import { cn } from "../primitives/cn";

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
  const onPointerDown = (event: TargetedPointerEvent<HTMLDialogElement>): void => {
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
