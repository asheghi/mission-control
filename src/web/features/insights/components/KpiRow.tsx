import { percent } from "../data/percent";
import type { Insights } from "../data/types";
import { Kpi } from "./Kpi";
export function KpiRow({ data }: { data: Insights }) {
  const { totals } = data;
  const points = totals.openPoints + totals.donePoints;
  const complete = percent(totals.donePoints, points);
  const itemsComplete = percent(totals.done, totals.total);
  return (
    <section class="insights-kpis" aria-label="Key figures">
      <Kpi label="Open" icon="layers" value={totals.open} href="#/list" caption={<><strong>{totals.doing}</strong> in progress</>} />
      <Kpi
        label="Blocked"
        icon="alert"
        value={totals.blocked}
        href="#/list?status=blocked"
        caption={totals.blocked > 0 ? `${percent(totals.blocked, totals.open)}% of open work` : "Nothing is blocked"}
        {...(totals.blocked > 0 ? { tone: "danger" as const } : {})}
      />
      <Kpi
        label="Overdue"
        icon="clock"
        value={totals.overdue}
        href="#/list?due=overdue"
        caption={totals.overdue > 0 ? "Past their due date" : "All on schedule"}
        {...(totals.overdue > 0 ? { tone: "danger" as const } : {})}
      />
      <Kpi
        label="Due this week"
        icon="calendar"
        value={totals.dueThisWeek}
        caption="In the next 7 days"
        {...(totals.dueThisWeek > 0 ? { tone: "warning" as const } : {})}
      />
      <Kpi
        label="Points"
        icon="target"
        value={<>{totals.openPoints}<span class="insights-kpi-sub"> / {totals.donePoints}</span></>}
        caption={points > 0 ? `open / done · ${complete}% complete` : `No estimates yet · ${itemsComplete}% of items done`}
      >
        <div
          class="insights-progress"
          role="progressbar"
          aria-label="Estimated points completed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={points > 0 ? complete : itemsComplete}
        >
          <span style={`width:${points > 0 ? complete : itemsComplete}%`} />
        </div>
      </Kpi>
      <Kpi
        label="Unassigned"
        icon="user"
        value={totals.unassignedOpen}
        href="#/list?assignee=unassigned"
        caption={totals.unassignedOpen > 0 ? "Open items without an owner" : "Every open item has an owner"}
      />
    </section>
  );
}
