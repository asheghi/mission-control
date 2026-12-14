import { Icon } from "../icons/Icon";
import { cn } from "./cn";

export interface AvatarProps {
  name: string;
  kind?: "human" | "agent";
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  class?: string;
  title?: string;
}

/** Initials avatar; agents get a small bot glyph so the kind reads without colour. */
export function Avatar({ name, kind = "human", color, size = "sm", class: className, title }: AvatarProps) {
  const initials = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span
      class={cn("ui-avatar", `ui-avatar-${size}`, kind === "agent" && "ui-avatar-agent", className)}
      style={color !== undefined ? `--avatar-bg:${color}` : undefined}
      title={title ?? `${name}${kind === "agent" ? " (agent)" : ""}`}
      aria-hidden="true"
    >
      {kind === "agent" ? <Icon name="bot" size={size === "xs" ? 10 : size === "lg" ? 18 : 12} /> : initials}
    </span>
  );
}
