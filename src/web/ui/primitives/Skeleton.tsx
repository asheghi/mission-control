import { cn } from "./cn";

export function Skeleton({ class: className, style }: { class?: string; style?: string }) {
  return <div class={cn("ui-skeleton", className)} style={style} aria-hidden="true" />;
}
