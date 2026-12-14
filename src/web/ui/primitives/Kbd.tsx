import type { ComponentChildren } from "preact";
import { cn } from "./cn";

export function Kbd({ children, class: className }: { children: ComponentChildren; class?: string }) {
  return <kbd class={cn("ui-kbd", className)}>{children}</kbd>;
}
