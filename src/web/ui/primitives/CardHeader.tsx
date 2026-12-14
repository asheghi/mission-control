import { cn } from "./cn";
import type { DivProps } from "./divProps";

export function CardHeader({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-header", className)} {...rest} />;
}
