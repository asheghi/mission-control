import { cn } from "./cn";

export function Separator({ vertical = false, class: className }: { vertical?: boolean; class?: string }) {
  return <div role="separator" aria-orientation={vertical ? "vertical" : "horizontal"} class={cn("ui-separator", vertical && "ui-separator-vertical", className)} />;
}
