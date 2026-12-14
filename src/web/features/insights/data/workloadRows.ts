import type { Participant } from "../../../lib/types";
import type { Insights, WorkloadRow } from "./types";

/** Assignee rows, busiest first; the Unassigned row always last. */
export function workloadRows(rows: Insights["byAssignee"], participants: readonly Participant[]): WorkloadRow[] {
  const mapped = rows.map((row): WorkloadRow => {
    const open = row.todo + row.doing + row.blocked;
    if (row.assignee === null) {
      return { key: "unassigned", name: "Unassigned", kind: null, color: undefined, href: "#/list?assignee=unassigned", todo: row.todo, doing: row.doing, blocked: row.blocked, open, points: row.points };
    }
    const color = participants.find((participant) => participant.id === row.assignee?.id)?.avatarColor;
    return {
      key: `p${row.assignee.id}`,
      name: row.assignee.name,
      kind: row.assignee.kind,
      color,
      href: `#/list?assignee=${row.assignee.id}`,
      todo: row.todo,
      doing: row.doing,
      blocked: row.blocked,
      open,
      points: row.points,
    };
  });
  return mapped.sort((a, b) => {
    if ((a.kind === null) !== (b.kind === null)) return a.kind === null ? 1 : -1;
    return b.open - a.open || b.points - a.points || a.name.localeCompare(b.name);
  });
}
