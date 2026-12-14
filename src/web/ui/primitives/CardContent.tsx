import { cn } from "./cn";
import type { DivProps } from "./divProps";

export function CardContent({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-content", className)} {...rest} />;
}
