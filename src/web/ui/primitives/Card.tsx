import { cn } from "./cn";
import type { DivProps } from "./divProps";

export function Card({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card", className)} {...rest} />;
}
