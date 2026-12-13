import type { ViewComponentProps } from "../../shell/types";
import { EmptyState } from "../../ui";

export function InsightsView(_props: ViewComponentProps) {
  return (
    <div class="page insights-view">
      <div class="page-header"><h1>Insights</h1></div>
      <div class="page-body"><EmptyState icon="chart" title="Insights are on the way" /></div>
    </div>
  );
}
