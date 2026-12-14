import type { AnchorHTMLAttributes } from "preact";
import { Icon } from "../icons/Icon";
import { buttonClass } from "./buttonClass";
import type { ButtonBaseProps } from "./buttonTypes";

export type LinkButtonProps = ButtonBaseProps & Omit<AnchorHTMLAttributes, "size" | "icon">;

/** A link that looks like a Button (shadcn's `asChild` pattern for anchors). */
export function LinkButton({ variant = "default", size = "default", icon, iconRight, class: className, children, ...rest }: LinkButtonProps) {
  const iconSize = size === "sm" || size === "icon-sm" ? 14 : 16;
  return (
    <a class={buttonClass(variant, size, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} size={iconSize} /> : null}
      {children}
      {iconRight !== undefined ? <Icon name={iconRight} size={iconSize} /> : null}
    </a>
  );
}
