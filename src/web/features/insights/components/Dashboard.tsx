import { useDirectory } from "../../../lib/directory/useDirectory";
import type { Insights } from "../data/types";
import { KpiRow } from "./KpiRow";
import { ThroughputCard } from "./ThroughputCard";
import { StatusCard } from "./StatusCard";
import { TypeCard } from "./TypeCard";
import { WorkloadCard } from "./WorkloadCard";
import { LabelsCard } from "./LabelsCard";
import { ActivityCard } from "./ActivityCard";
import { PriorityCard } from "./PriorityCard";
import { DueCard } from "./DueCard";
export function Dashboard({ data }: { data: Insights }) {
  const directory = useDirectory();
  const year = Number(data.today.slice(0, 4));
  return (
    <div class="insights">
      <KpiRow data={data} />
      <div class="insights-grid">
        <ThroughputCard data={data} year={year} />
        <div class="insights-stack">
          <StatusCard data={data} />
          <TypeCard data={data} />
        </div>
        <WorkloadCard data={data} participants={directory.participants} />
        <div class="insights-stack">
          <LabelsCard data={data} />
        </div>
        <ActivityCard entries={data.activity} participants={directory.participants} year={year} />
        <div class="insights-stack">
          <PriorityCard data={data} />
          <DueCard
            title="Overdue"
            description="Open items past their due date"
            items={data.overdueItems}
            total={data.totals.overdue}
            href="#/list?due=overdue"
            emptyTitle="Nothing overdue"
            emptyIcon="check"
            participants={directory.participants}
          />
          <DueCard
            title="Due soon"
            description="Open items due in the next 7 days"
            items={data.dueSoonItems}
            total={data.totals.dueThisWeek}
            emptyTitle="Nothing due this week"
            emptyIcon="calendar"
            participants={directory.participants}
          />
        </div>
      </div>
    </div>
  );
}
