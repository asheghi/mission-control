// Insights: a shadcn-style dashboard over GET /api/insights — KPI cards, then
// a responsive grid of chart and list cards. Charts are plain HTML/CSS bars
// coloured only through design tokens, each paired with a visually hidden
// data table so screen readers get the numbers rather than the picture.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import type { Priority, WorkStatus } from "../../../domain/types";
import { absoluteTime, localToday, relativeTime } from "../../lib/dates";
import { useDirectory } from "../../lib/directory";
import type { Participant, WorkItem } from "../../lib/types";
import type { ViewComponentProps } from "../../shell/types";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DueBadge,
  EmptyState,
  Icon,
  LabelBadge,
  PRIORITY_LABELS,
  PriorityIcon,
  STATUS_LABELS,
  STATUS_ORDER,
  Skeleton,
  StatusIcon,
  TypeIcon,
  cn,
  type IconName,
} from "../../ui";
import {
  barWidth,
  describeActivity,
  longDate,
  percent,
  shares,
  shortDate,
  summarizeThroughput,
  workloadRows,
  type ActivityEntry,
  type Insights,
} from "./data";
import { useInsights } from "./hooks";

const ACTIVITY_PREVIEW = 15;

export function InsightsView({ refreshGeneration, onAuthenticationFailure }: ViewComponentProps) {
  const { data, error, loading, reload } = useInsights(refreshGeneration, onAuthenticationFailure);
  const today = data?.today ?? localToday();

  return (
    <div class="page insights-view">
      <div class="page-header">
        <div class="page-header-title">
          <Icon name="chart" size={16} />
          <h1>Insights</h1>
          <span class="insights-asof">as of {longDate(today)}</span>
        </div>
        <div class="page-header-actions">
          <Button variant="ghost" size="sm" icon="activity" loading={loading && data !== null} onClick={reload}>
            Refresh
          </Button>
        </div>
      </div>
      <div class="page-body">
        <p class="sr-only" role="status" aria-live="polite">{loading ? "Loading insights…" : ""}</p>
        {data !== null ? (
          <>
            {error !== null ? (
              <div class="insights-banner" role="alert">
                <Icon name="alert" size={14} />
                <span>Could not refresh: {error}</span>
                <Button variant="outline" size="sm" onClick={reload}>Retry</Button>
              </div>
            ) : null}
            <Dashboard data={data} />
          </>
        ) : error !== null ? (
          <Card class="insights-error">
            <EmptyState
              icon="alert"
              title="Could not load insights"
              description={error}
              action={<Button variant="outline" icon="activity" onClick={reload}>Try again</Button>}
            />
          </Card>
        ) : (
          <DashboardSkeleton />
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- Layout

function Dashboard({ data }: { data: Insights }) {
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

function DashboardSkeleton() {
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

// -------------------------------------------------------------------- KPIs

interface KpiProps {
  label: string;
  value: ComponentChildren;
  caption: ComponentChildren;
  icon: IconName;
  tone?: "danger" | "warning";
  href?: string;
  children?: ComponentChildren;
}

function Kpi({ label, value, caption, icon, tone, href, children }: KpiProps) {
  const body = (
    <>
      <div class="insights-kpi-top">
        <span class="insights-kpi-label">{label}</span>
        <Icon name={icon} size={15} class="insights-kpi-icon" />
      </div>
      <div class="insights-kpi-value">{value}</div>
      <div class="insights-kpi-caption">{caption}</div>
      {children}
    </>
  );
  const className = cn("ui-card", "insights-kpi", tone !== undefined && `is-${tone}`, href !== undefined && "is-link");
  return href !== undefined ? <a class={className} href={href}>{body}</a> : <div class={className}>{body}</div>;
}

function KpiRow({ data }: { data: Insights }) {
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

// ------------------------------------------------------------- Throughput

function ThroughputCard({ data, year }: { data: Insights; year: number }) {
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

// ----------------------------------------------------------------- Status

function StatusCard({ data }: { data: Insights }) {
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

// ------------------------------------------------------------------- Type

function TypeCard({ data }: { data: Insights }) {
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

// --------------------------------------------------------------- Priority

function PriorityCard({ data }: { data: Insights }) {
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
                <span class={`fill fill-p${row.priority as Priority}`} style={`width:${barWidth(row.open, max)}%`} />
              </span>
              <span class="insights-row-value insights-num">{row.open}<span class="muted pct">{pct[index] ?? 0}%</span></span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

// ----------------------------------------------------------------- Labels

const LABEL_LIMIT = 8;

function LabelsCard({ data }: { data: Insights }) {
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

// --------------------------------------------------------------- Workload

function WorkloadCard({ data, participants }: { data: Insights; participants: readonly Participant[] }) {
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

// -------------------------------------------------------------- Due lists

interface DueCardProps {
  title: string;
  description: string;
  items: readonly WorkItem[];
  total: number;
  href?: string;
  emptyTitle: string;
  emptyIcon: IconName;
  participants: readonly Participant[];
}

function DueCard({ title, description, items, total, href, emptyTitle, emptyIcon, participants }: DueCardProps) {
  return (
    <Card class="insights-card">
      <CardHeader class="insights-card-header-row">
        <div>
          <CardTitle>{title} {total > 0 ? <Badge tone={title === "Overdue" ? "danger" : "warning"} class="insights-count">{total}</Badge> : null}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {total > 0 && href !== undefined ? <a class="insights-viewall" href={href}>View all<Icon name="arrowRight" size={13} /></a> : null}
      </CardHeader>
      <CardContent class="insights-list-content">
        {items.length === 0 ? (
          <MiniEmpty icon={emptyIcon} title={emptyTitle} />
        ) : (
          <ul class="insights-items">
            {items.slice(0, 6).map((item) => {
              const color = item.assignee !== null ? participants.find((participant) => participant.id === item.assignee?.id)?.avatarColor : undefined;
              return (
                <li key={item.id}>
                  <StatusIcon status={item.status} />
                  <span class="insights-num id">#{item.id}</span>
                  <a class="title" href={`#/item/${item.id}`}>{item.title}</a>
                  {item.assignee !== null ? (
                    <Avatar name={item.assignee.name} kind={item.assignee.kind} size="xs" {...(color !== undefined ? { color } : {})} />
                  ) : (
                    <span class="ui-avatar ui-avatar-xs ui-avatar-empty" title="Unassigned"><Icon name="user" size={10} /></span>
                  )}
                  {item.dueDate !== null ? <DueBadge date={item.dueDate} compact /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function MiniEmpty({ icon, title }: { icon: IconName; title: string }) {
  return (
    <div class="insights-mini-empty">
      <span class="ui-empty-icon"><Icon name={icon} size={16} /></span>
      <span>{title}</span>
    </div>
  );
}

// --------------------------------------------------------------- Activity

const ACTIVITY_ICONS: Readonly<Record<string, IconName>> = {
  created: "plus",
  assignee: "user",
  edit: "pencil",
  date: "calendar",
  label: "tag",
  link: "link",
  move: "cornerDownRight",
  other: "activity",
};

function ActivityCard({ entries, participants, year }: { entries: readonly ActivityEntry[]; participants: readonly Participant[]; year: number }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? entries : entries.slice(0, ACTIVITY_PREVIEW);
  const now = Date.now();
  return (
    <Card class="insights-card insights-span-wide">
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
        <CardDescription>The latest changes across the board</CardDescription>
      </CardHeader>
      <CardContent class="insights-list-content">
        {entries.length === 0 ? (
          <MiniEmpty icon="activity" title="No activity yet" />
        ) : (
          <>
            <ol class="insights-activity">
              {visible.map((entry) => {
                const participant = participants.find((candidate) => candidate.id === entry.actorId);
                const sentence = describeActivity(entry, year);
                return (
                  <li key={entry.id}>
                    <span class="insights-activity-avatar">
                      <Avatar
                        name={entry.actorName}
                        kind={participant?.kind ?? "human"}
                        size="sm"
                        {...(participant !== undefined ? { color: participant.avatarColor } : {})}
                      />
                      <span class="insights-activity-glyph" aria-hidden="true">
                        {sentence.status !== undefined ? <StatusIcon status={sentence.status} size={11} /> : <Icon name={ACTIVITY_ICONS[sentence.kind] ?? "activity"} size={10} />}
                      </span>
                    </span>
                    <p class="insights-activity-text">
                      <strong>{entry.actorName}</strong> {sentence.action}{" "}
                      <a href={`#/item/${entry.itemId}`} aria-label={`#${entry.itemId} ${entry.itemTitle}`}>
                        <span class="insights-num id">#{entry.itemId}</span> {entry.itemTitle}
                      </a>
                      {sentence.detail !== null ? <> {sentence.detail}</> : null}
                    </p>
                    <time class="insights-activity-time" dateTime={entry.createdAt} title={absoluteTime(entry.createdAt)}>
                      {relativeTime(entry.createdAt, now)}
                    </time>
                  </li>
                );
              })}
            </ol>
            {entries.length > ACTIVITY_PREVIEW ? (
              <div class="insights-activity-more">
                <Button variant="ghost" size="sm" iconRight={expanded ? "chevronDown" : "chevronRight"} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
                  {expanded ? "Show less" : `Show all ${entries.length}`}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
