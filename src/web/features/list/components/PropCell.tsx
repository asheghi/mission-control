import type { ComponentChildren } from "preact";
import { cn } from "../../../ui/primitives/cn";

export function PropCell({ children, class: className }: { children: ComponentChildren; class?: string }) {
  return <td class={cn("wl-prop-cell", className)}>{children}</td>;
}
