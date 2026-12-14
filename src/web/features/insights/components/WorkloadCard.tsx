import type { WorkStatus } from "../../../../domain/types";
import type { Participant } from "../../../lib/types";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Badge } from "../../../ui/primitives/Badge";
import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { Icon } from "../../../ui/icons/Icon";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { cn } from "../../../ui/primitives/cn";
import { barWidth } from "../data/barWidth";
import type { Insights } from "../data/types";
import { workloadRows } from "../data/workloadRows";
import { MiniEmpty } from "./MiniEmpty";
export function WorkloadCard({ data, participants }: { data: Insights; participants: readonly Participant[] }) {
  const rows = workloadRows(data.byAssignee, participants);
  const max = rows.reduce((value, row) => Math.max(value, row.open), 0);
  const segments: readonly Exclude<WorkStatus, "done">[] = ["todo", "doing", "blocked"];
  return (
    <Card class="insights-card insights-span-wide">
      <CardHeader>
        <CardTitle>Workload</CardTitle>
        <CardDescription>Open items and estimated points per assignee</CardDescription>
      </CardHeader>
      <CardContent>
        <div class="insights-legend" aria-hidden="true">
          {segments.map((status) => <span key={status}><i class={`swatch seg-${status}`} />{STATUS_LABELS[status]}</span>)}
        </div>
        {rows.length === 0 ? (
          <MiniEmpty icon="users" title="No open work" />
        ) : (
          <ul class="insights-rows insights-workload">
            {rows.map((row) => (
              <li key={row.key}>
                <a
                  class="insights-row"
                  href={row.href}
                  aria-label={`${row.name}${row.kind === "agent" ? " (agent)" : ""}: ${row.open} open — ${row.todo} to do, ${row.doing} in progress, ${row.blocked} blocked; ${row.points} points`}
                >
                  <span class="insights-row-label">
                    {row.kind === null ? (
                      <span class="ui-avatar ui-avatar-sm ui-avatar-empty"><Icon name="user" size={12} /></span>
                    ) : (
                      <Avatar name={row.name} kind={row.kind} size="sm" {...(row.color !== undefined ? { color: row.color } : {})} />
                    )}
                    <span class={cn("name", row.kind === null && "muted")}>{row.name}</span>
                    {row.kind === "agent" ? <Badge tone="violet" class="insights-agent">agent</Badge> : null}
                  </span>
                  <span class="insights-bar insights-bar-stacked" aria-hidden="true">
                    <span class="track" style={`width:${barWidth(row.open, max)}%`}>
                      {segments.map((status) => row[status] > 0 ? (
                        <span key={status} class={`seg seg-${status}`} style={`flex-grow:${row[status]}`} />
                      ) : null)}
                    </span>
                  </span>
                  <span class="insights-row-value insights-num">
                    {row.open}
                    <span class="muted pts">{row.points} pt</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
