import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "../icons/Icon";
import { cn } from "./cn";

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ComponentChildren;
  action?: ComponentChildren;
  class?: string;
}

export function EmptyState({ icon = "inbox", title, description, action, class: className }: EmptyStateProps) {
  return (
    <div class={cn("ui-empty", className)}>
      <span class="ui-empty-icon"><Icon name={icon} size={20} /></span>
      <p class="ui-empty-title">{title}</p>
      {description !== undefined ? <p class="ui-empty-description">{description}</p> : null}
      {action !== undefined ? <div class="ui-empty-action">{action}</div> : null}
    </div>
  );
}
