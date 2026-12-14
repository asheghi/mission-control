import type { ComponentChildren } from "preact";
import { cn } from "../primitives/cn";
import type { PopoverTriggerProps } from "../overlays/Popover";

/** A compact, borderless button that shows a property and opens its picker. */
export function PropertyTrigger({ triggerProps, children, label, class: className, variant = "ghost" }: {
  triggerProps: PopoverTriggerProps;
  children: ComponentChildren;
  label: string;
  class?: string;
  variant?: "ghost" | "outline";
}) {
  const { ref, ...rest } = triggerProps;
  return (
    <button
      type="button"
      ref={ref}
      class={cn("property-trigger", `property-trigger-${variant}`, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}
