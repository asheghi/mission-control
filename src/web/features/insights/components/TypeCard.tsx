import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { barWidth } from "../data/barWidth";
import type { Insights } from "../data/types";

export function TypeCard({ data }: { data: Insights }) {
  const max = data.byType.reduce((value, row) => Math.max(value, row.open + row.done), 0);
  return (
    <Card class="insights-card">
      <CardHeader>
        <CardTitle>Work by type</CardTitle>
        <CardDescription>Open and done items per type</CardDescription>
      </CardHeader>
      <CardContent>
        <div class="insights-legend" aria-hidden="true">
          <span><i class="swatch swatch-open" />Open</span>
          <span><i class="swatch swatch-done" />Done</span>
        </div>
        <ul class="insights-rows">
          {data.byType.map((row) => {
            const label = WORK_ITEM_TYPE_LABELS[row.type];
            return (
              <li key={row.type}>
                <a class="insights-row" href={`#/list?type=${row.type}`} aria-label={`${label}: ${row.open} open, ${row.done} done`}>
                  <span class="insights-row-label"><TypeIcon type={row.type} />{label}</span>
                  <span class={`insights-bar insights-bar-type type-${row.type}`} aria-hidden="true">
                    <span class="fill-open" style={`width:${barWidth(row.open, max, 0)}%`} />
                    <span class="fill-done" style={`width:${barWidth(row.done, max, 0)}%`} />
                  </span>
                  <span class="insights-row-value insights-num">{row.open}<span class="muted"> / {row.done}</span></span>
                </a>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
