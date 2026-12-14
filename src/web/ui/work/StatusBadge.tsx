import type { WorkStatus } from "../../../domain/types";
import { cn } from "../primitives/cn";
import { STATUS_LABELS } from "./statusLabels";
import { StatusIcon } from "./StatusIcon";

export function StatusBadge({ status, class: className }: { status: WorkStatus; class?: string }) {
  return (
    <span class={cn("status-badge", `status-${status}`, className)}>
      <StatusIcon status={status} size={12} />
      {STATUS_LABELS[status]}
    </span>
  );
}
