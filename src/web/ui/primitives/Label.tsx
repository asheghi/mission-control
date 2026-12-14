import type { LabelHTMLAttributes } from "preact";
import { cn } from "./cn";

export function Label({ class: className, ...rest }: LabelHTMLAttributes & { class?: string }) {
  return <label class={cn("ui-label", className)} {...rest} />;
}
