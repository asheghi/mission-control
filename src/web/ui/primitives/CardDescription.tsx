import type { HTMLAttributes } from "preact";
import { cn } from "./cn";

export function CardDescription({ class: className, ...rest }: HTMLAttributes<HTMLParagraphElement> & { class?: string }) {
  return <p class={cn("ui-card-description", className)} {...rest} />;
}
