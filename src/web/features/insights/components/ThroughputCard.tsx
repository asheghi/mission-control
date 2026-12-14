import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { cn } from "../../../ui/primitives/cn";
import { shortDate } from "../data/shortDate";
import { summarizeThroughput } from "../data/summarizeThroughput";
import type { Insights } from "../data/types";

export function ThroughputCard({ data, year }: { data: Insights; year: number }) {
  const weeks = data.throughput;
  const summary = summarizeThroughput(weeks);
  const { top, ticks } = summary.scale;
  const headingId = "insights-throughput-title";
  const net = summary.net;
  return (
    <Card class="insights-card insights-span-wide">
      <CardHeader>
        <CardTitle id={headingId}>Throughput</CardTitle>
        <CardDescription>
          Items created vs closed per week, last {weeks.length} weeks ·{" "}
          <span class="insights-num">{summary.created}</span> created,{" "}
          <span class="insights-num">{summary.closed}</span> closed
          {summary.created + summary.closed > 0 ? (
            <> · <span class={cn("insights-net", net > 0 && "is-up", net < 0 && "is-down")}>{net > 0 ? `backlog −${net}` : net < 0 ? `backlog +${-net}` : "backlog flat"}</span></>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="insights-legend" aria-hidden="true">
          <span><i class="swatch swatch-created" />Created</span>
          <span><i class="swatch swatch-closed" />Closed</span>
        </div>
        <figure class="insights-columns" aria-labelledby={headingId}>
          <div class="insights-columns-plot" aria-hidden="true">
            <div class="insights-columns-axis">
              {ticks.slice().reverse().map((tick) => <span key={tick} style={`bottom:${(tick / top) * 100}%`}>{tick}</span>)}
            </div>
            <div class="insights-columns-area">
              {ticks.map((tick) => <span key={tick} class="gridline" style={`bottom:${(tick / top) * 100}%`} />)}
              {weeks.map((week) => (
                <div key={week.weekStart} class="insights-columns-group" title={`Week of ${shortDate(week.weekStart, year)}: ${week.created} created, ${week.closed} closed`}>
                  <span class="bar bar-created" style={`height:${(week.created / top) * 100}%`} />
                  <span class="bar bar-closed" style={`height:${(week.closed / top) * 100}%`} />
                </div>
              ))}
            </div>
          </div>
          <div class="insights-columns-labels" aria-hidden="true">
            {weeks.map((week, index) => (
              <span key={week.weekStart} class={cn(index % 2 === 1 && "is-odd")}>{shortDate(week.weekStart, year)}</span>
            ))}
          </div>
          <table class="sr-only">
            <caption>Items created and closed per week</caption>
            <thead><tr><th scope="col">Week of</th><th scope="col">Created</th><th scope="col">Closed</th></tr></thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.weekStart}><th scope="row">{shortDate(week.weekStart, year)}</th><td>{week.created}</td><td>{week.closed}</td></tr>
              ))}
            </tbody>
          </table>
        </figure>
      </CardContent>
    </Card>
  );
}
