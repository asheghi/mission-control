import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { Skeleton } from "../../../ui/primitives/Skeleton";

export function DashboardSkeleton() {
  return (
    <div class="insights" aria-hidden="true">
      <div class="insights-kpis">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index} class="insights-kpi">
            <Skeleton style="width:45%;height:0.75rem" />
            <Skeleton style="width:35%;height:1.75rem;margin-top:0.75rem" />
            <Skeleton style="width:60%;height:0.625rem;margin-top:0.75rem" />
          </Card>
        ))}
      </div>
      <div class="insights-grid">
        {[18, 18, 16, 16].map((height, index) => (
          <Card key={index} class="insights-skeleton-card">
            <CardHeader><Skeleton style="width:30%;height:0.875rem" /></CardHeader>
            <CardContent><Skeleton style={`height:${height}rem`} /></CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
