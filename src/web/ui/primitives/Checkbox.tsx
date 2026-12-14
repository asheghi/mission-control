import type { InputHTMLAttributes } from "preact";
import { cn } from "./cn";

export function Checkbox({ class: className, ...rest }: Omit<InputHTMLAttributes, "type"> & { class?: string }) {
  return <input type="checkbox" class={cn("ui-checkbox", className)} {...rest} />;
}
