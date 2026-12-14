import type { ButtonSize, ButtonVariant } from "./buttonTypes";
import { cn } from "./cn";

export function buttonClass(variant: ButtonVariant = "default", size: ButtonSize = "default", extra?: string): string {
  return cn("ui-btn", `ui-btn-${variant}`, `ui-btn-size-${size}`, extra);
}
