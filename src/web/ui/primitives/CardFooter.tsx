import { cn } from "./cn";
import type { DivProps } from "./divProps";

export function CardFooter({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-footer", className)} {...rest} />;
}
