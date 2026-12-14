import type { Ref, SelectHTMLAttributes } from "preact";
import { Icon } from "../icons/Icon";
import { cn } from "./cn";

/**
 * A native select dressed as shadcn's Select trigger. Native on purpose:
 * keyboard, screen-reader, and mobile behaviour come from the platform.
 */
export function NativeSelect(
  { class: className, children, elementRef, ...rest }: SelectHTMLAttributes & { class?: string; elementRef?: Ref<HTMLSelectElement> },
) {
  return (
    <span class={cn("ui-select", className)}>
      <select ref={elementRef ?? null} {...rest}>{children}</select>
      <Icon name="chevronDown" size={14} class="ui-select-chevron" />
    </span>
  );
}
