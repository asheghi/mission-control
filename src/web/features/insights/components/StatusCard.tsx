import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { STATUS_ORDER } from "../../../ui/work/statusOrder";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { percent } from "../data/percent";
import { shares } from "../data/shares";
import type { Insights } from "../data/types";

export function StatusCard({ data }: { data: Insights }) {
  const counts = STATUS_ORDER.map((status) => data.totals[status]);
  const pct = shares(counts);
  const total = data.totals.total;
  return (
    <Card class="insights-card">
      <CardHeader>
        <CardTitle>Status</CardTitle>
        <CardDescription><span class="insights-num">{total}</span> items · {percent(data.totals.done, total)}% done</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          class="insights-stacked"
          role="img"
          aria-label={`Status breakdown: ${STATUS_ORDER.map((status, index) => `${STATUS_LABELS[status]} ${counts[index] ?? 0}`).join(", ")}`}
        >
          {STATUS_ORDER.map((status, index) => (counts[index] ?? 0) > 0 ? (
            <span key={status} class={`seg seg-${status}`} style={`flex-grow:${counts[index] ?? 0}`} title={`${STATUS_LABELS[status]}: ${counts[index] ?? 0}`} />
          ) : null)}
        </div>
        <ul class="insights-status-legend">
          {STATUS_ORDER.map((status, index) => (
            <li key={status}>
              <a href={`#/list?status=${status}`}>
                <StatusIcon status={status} />
                <span class="name">{STATUS_LABELS[status]}</span>
                <span class="insights-num count">{counts[index] ?? 0}</span>
                <span class="insights-num pct">{pct[index] ?? 0}%</span>
              </a>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
