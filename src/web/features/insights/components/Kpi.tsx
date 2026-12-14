import type { ComponentChildren } from "preact";
import { Icon } from "../../../ui/icons/Icon";
import type { IconName } from "../../../ui/icons/Icon";
import { cn } from "../../../ui/primitives/cn";

interface KpiProps {
  label: string;
  value: ComponentChildren;
  caption: ComponentChildren;
  icon: IconName;
  tone?: "danger" | "warning";
  href?: string;
  children?: ComponentChildren;
}

export function Kpi({ label, value, caption, icon, tone, href, children }: KpiProps) {
  const body = (
    <>
      <div class="insights-kpi-top">
        <span class="insights-kpi-label">{label}</span>
        <Icon name={icon} size={15} class="insights-kpi-icon" />
      </div>
      <div class="insights-kpi-value">{value}</div>
      <div class="insights-kpi-caption">{caption}</div>
      {children}
    </>
  );
  const className = cn("ui-card", "insights-kpi", tone !== undefined && `is-${tone}`, href !== undefined && "is-link");
  return href !== undefined ? <a class={className} href={href}>{body}</a> : <div class={className}>{body}</div>;
}
