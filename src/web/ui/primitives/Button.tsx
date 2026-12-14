// shadcn/ui primitives, ported to Preact. Same names, variants, and sizes as
// the React originals so the vocabulary carries over; styling lives in
// ui.css and reads only the semantic tokens in design-system/tokens.css.
import type { ButtonHTMLAttributes, Ref } from "preact";
import { Icon } from "../icons/Icon";
import { buttonClass } from "./buttonClass";
import type { ButtonBaseProps } from "./buttonTypes";

export type ButtonProps = ButtonBaseProps & Omit<ButtonHTMLAttributes, "size" | "icon"> & {
  /** Preact core does not pass `ref` to function components, and the compat
      layer's ref forwarding would bundle all of preact/compat, so the element
      ref is an ordinary prop. */
  elementRef?: Ref<HTMLButtonElement>;
};

export function Button(
  { variant = "default", size = "default", icon, iconRight, loading = false, class: className, children, type, disabled, elementRef, ...rest }: ButtonProps,
) {
  const iconSize = size === "sm" || size === "icon-sm" ? 14 : 16;
  return (
    <button
      ref={elementRef ?? null}
      type={type ?? "button"}
      class={buttonClass(variant, size, className)}
      disabled={Boolean(disabled) || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Icon name="loader" size={iconSize} class="ui-spin" /> : icon !== undefined ? <Icon name={icon} size={iconSize} /> : null}
      {children}
      {iconRight !== undefined ? <Icon name={iconRight} size={iconSize} /> : null}
    </button>
  );
}
