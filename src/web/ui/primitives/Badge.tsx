import type { HTMLAttributes } from "preact";
import { Icon, type IconName } from "../icons/Icon";
import { cn } from "./cn";

export type BadgeVariant = "default" | "secondary" | "outline" | "destructive";
export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "violet";

export interface BadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, "icon"> {
  variant?: BadgeVariant;
  /** A soft tinted badge in a semantic hue; overrides the variant colours. */
  tone?: BadgeTone;
  icon?: IconName;
  class?: string;
}

export function Badge({ variant = "secondary", tone, icon, class: className, children, ...rest }: BadgeProps) {
  return (
    <span class={cn("ui-badge", `ui-badge-${variant}`, tone !== undefined && `ui-tone-${tone}`, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}
