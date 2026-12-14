import type { InputHTMLAttributes, Ref } from "preact";
import { cn } from "./cn";

export function Input(
  { class: className, elementRef, ...rest }: InputHTMLAttributes & { class?: string; elementRef?: Ref<HTMLInputElement> },
) {
  return <input ref={elementRef ?? null} class={cn("ui-input", className)} {...rest} />;
}
