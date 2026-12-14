import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { LabelBadge } from "../../../ui/work/LabelBadge";
import { barWidth } from "../data/barWidth";
import type { Insights } from "../data/types";
import { MiniEmpty } from "./MiniEmpty";
const LABEL_LIMIT = 8;

export function LabelsCard({ data }: { data: Insights }) {
  const rows = data.byLabel.filter((row) => row.open > 0).slice(0, LABEL_LIMIT);
  const max = rows.reduce((value, row) => Math.max(value, row.open), 0);
  return (
    <Card class="insights-card">
      <CardHeader>
        <CardTitle>Labels</CardTitle>
        <CardDescription>Top labels by open items</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <MiniEmpty icon="tag" title="No labelled open work" />
        ) : (
          <ul class="insights-rows">
            {rows.map((row) => (
              <li key={row.label.id}>
                <a class="insights-row" href={`#/list?label=${encodeURIComponent(row.label.name)}`} aria-label={`Label ${row.label.name}: ${row.open} open`}>
                  <span class="insights-row-label"><LabelBadge label={row.label} /></span>
                  <span class="insights-bar" aria-hidden="true">
                    <span class="fill fill-label" style={`width:${barWidth(row.open, max)}%;--label-color:${row.label.color}`} />
                  </span>
                  <span class="insights-row-value insights-num">{row.open}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
