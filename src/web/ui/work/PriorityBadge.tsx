import type { Priority } from "../../../domain/types";
import { cn } from "../primitives/cn";
import { PRIORITY_LABELS } from "./priorityLabels";
import { PriorityIcon } from "./PriorityIcon";

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span class={cn("priority-badge", `priority-${priority}`)} title={`Priority: ${PRIORITY_LABELS[priority]} (P${priority})`}>
      <PriorityIcon priority={priority} size={12} />
      P{priority}
    </span>
  );
}
