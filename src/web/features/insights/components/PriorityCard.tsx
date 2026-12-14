import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { barWidth } from "../data/barWidth";
import { shares } from "../data/shares";
import type { Insights } from "../data/types";

export function PriorityCard({ data }: { data: Insights }) {
  const max = data.byPriority.reduce((value, row) => Math.max(value, row.open), 0);
  const pct = shares(data.byPriority.map((row) => row.open));
  return (
    <Card class="insights-card">
      <CardHeader>
        <CardTitle>Priority</CardTitle>
        <CardDescription>Open items by priority</CardDescription>
      </CardHeader>
      <CardContent>
        <ul class="insights-rows">
          {data.byPriority.map((row, index) => (
            <li key={row.priority} class="insights-row" aria-label={`${PRIORITY_LABELS[row.priority]}: ${row.open} open`}>
              <span class="insights-row-label"><PriorityIcon priority={row.priority} />{PRIORITY_LABELS[row.priority]}</span>
              <span class="insights-bar" aria-hidden="true">
                <span class={`fill fill-p${row.priority}`} style={`width:${barWidth(row.open, max)}%`} />
              </span>
              <span class="insights-row-value insights-num">{row.open}<span class="muted pct">{pct[index] ?? 0}%</span></span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
