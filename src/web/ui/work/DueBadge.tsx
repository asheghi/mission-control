import { Icon } from "../icons/Icon";
import { dueState } from "../../lib/dates/dueState";
import { formatDueDate } from "../../lib/dates/formatDueDate";
import { cn } from "../primitives/cn";

export function DueBadge({ date, done = false, compact = false }: { date: string; done?: boolean; compact?: boolean }) {
  const state = done ? "later" : dueState(date);
  const text = formatDueDate(date);
  return (
    <span class={cn("due-badge", `due-${state}`, compact && "due-compact")} title={`Due ${date}${state === "overdue" ? " (overdue)" : ""}`}>
      <Icon name="calendar" size={12} />
      {text}
    </span>
  );
}
