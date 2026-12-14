import type { Ref, TextareaHTMLAttributes } from "preact";
import { cn } from "./cn";

export function Textarea(
  { class: className, elementRef, ...rest }: TextareaHTMLAttributes & { class?: string; elementRef?: Ref<HTMLTextAreaElement> },
) {
  return <textarea ref={elementRef ?? null} class={cn("ui-textarea", className)} {...rest} />;
}
