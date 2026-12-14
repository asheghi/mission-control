import type { HTMLAttributes } from "preact";
import { cn } from "./cn";

export function CardTitle({ class: className, ...rest }: HTMLAttributes<HTMLHeadingElement> & { class?: string }) {
  return <h3 class={cn("ui-card-title", className)} {...rest} />;
}
