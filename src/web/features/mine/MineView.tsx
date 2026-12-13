// My work — a personal inbox: everything assigned to or mentioning the
// signed-in participant, grouped by status, urgent and overdue work first.
import type { JSX } from "preact";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { WorkStatus } from "../../../domain/types";
import * as api from "../../api.js";
import { openCreateItem } from "../../lib/bus";
import { localToday } from "../../lib/dates";
import { useDirectory } from "../../lib/directory";
import type { Directory } from "../../lib/directory";
import { isTerminalAuthError } from "../../public-errors.js";
import { safeErrorMessage } from "../../shell/safe-error";
import type { ViewComponentProps } from "../../shell/types";
import {
  Avatar,
  Badge,
  Button,
  cn,
  DueBadge,
  EmptyState,
  Icon,
  LabelBadge,
  LinkButton,
  PRIORITY_LABELS,
  PriorityIcon,
  PropertyTrigger,
  Skeleton,
  STATUS_LABELS,
  StatusIcon,
  StatusPicker,
  TabsList,
  toast,
  TypeIcon,
} from "../../ui";
import { groupMineRows, mineHashForTab, mineRowsFromResponse, mineTabCounts, mineTabFromHash } from "./data";
import type { MineRow, MineTab } from "./data";

const PAGE_SIZE = 100;
/** Enough for any personal inbox; beyond this the list says it is partial. */
const MAX_PAGES = 10;

interface MineApi {
  myWork: (params: Record<string, string | number>) => Promise<unknown>;
  updateItem: (id: number, patch: Record<string, unknown>) => Promise<unknown>;
}
const mineApi = api as unknown as MineApi;

function MineRowItem({ row, directory, onStatus }: { row: MineRow; directory: Directory; onStatus: (id: number, status: WorkStatus) => void }) {
  const { item } = row;
  const href = `#/item/${item.id}`;
  const done = item.status === "done";
  const onClick = (event: JSX.TargetedMouseEvent<HTMLLIElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, .ui-popover") !== null) return;
    if (window.getSelection()?.toString()) return;
    location.hash = href;
  };
  return (
    <li class={cn("mine-row", done && "is-done")} data-id={String(item.id)} onClick={onClick}>
      <StatusPicker
        value={item.status}
        onChange={(status) => onStatus(item.id, status)}
        trigger={(props) => (
          <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[item.status]}. Change status`} class="mine-status-trigger">
            <StatusIcon status={item.status} size={15} />
          </PropertyTrigger>
        )}
      />
      <TypeIcon type={item.type} />
      <span class="mine-id">{item.id}</span>
      <a class="mine-title" href={href}>{item.title}</a>
      <span class="mine-reasons">
        {row.assigned ? <Badge tone="neutral" icon="user" class="mine-reason">Assigned</Badge> : null}
        {row.mentioned ? <Badge tone="info" icon="message" class="mine-reason">Mentioned</Badge> : null}
      </span>
      <span class="mine-meta">
        {item.labels.length > 0 ? (
          <span class="mine-labels">
            {item.labels.slice(0, 2).map((label) => (
              <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: directory.labels.find((entry) => entry.id === label.id)?.color ?? "var(--muted-foreground)" }} />
            ))}
            {item.labels.length > 2 ? <span class="mine-more">+{item.labels.length - 2}</span> : null}
          </span>
        ) : null}
        {item.dueDate !== null ? <DueBadge date={item.dueDate} done={done} /> : null}
        <span class="mine-priority" title={`Priority: ${PRIORITY_LABELS[item.priority]} (P${item.priority})`}>
          <PriorityIcon priority={item.priority} />
          <span class="sr-only">Priority {PRIORITY_LABELS[item.priority]}</span>
        </span>
      </span>
    </li>
  );
}

function LoadingRows() {
  return (
    <div class="mine-skeleton" aria-hidden="true">
      {[58, 72, 44, 64, 50].map((width, index) => (
        <div key={index} class="mine-skeleton-row">
          <Skeleton class="mine-sk-dot" />
          <Skeleton style={`width:${width}%`} />
          <Skeleton style="width:4rem;margin-left:auto" />
        </div>
      ))}
    </div>
  );
}

export function MineView({ refreshGeneration, onAuthenticationFailure }: ViewComponentProps) {
  const directory = useDirectory();
  const [tab, setTab] = useState<MineTab>(() => mineTabFromHash(location.hash));
  const [rows, setRows] = useState<readonly MineRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [partial, setPartial] = useState(false);
  const [error, setError] = useState("");
  const requestGeneration = useRef(0);
  const rowsRef = useRef<readonly MineRow[]>([]);

  const publish = useCallback((next: readonly MineRow[]) => {
    rowsRef.current = next;
    setRows(next);
  }, []);

  // One fetch covers every tab: a personal inbox is small, so the tabs and
  // their counts are computed locally instead of paging per status.
  const load = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError("");
    try {
      const collected: MineRow[] = [];
      const seen = new Set<number>();
      let cursor: string | null = null;
      let pages = 0;
      do {
        const params: Record<string, string | number> = { limit: PAGE_SIZE };
        if (cursor !== null) params.cursor = cursor;
        const page = mineRowsFromResponse(await mineApi.myWork(params));
        if (generation !== requestGeneration.current) return;
        if (page === null) throw new Error("Unexpected response from the server.");
        for (const row of page.rows) {
          if (seen.has(row.item.id)) continue;
          seen.add(row.item.id);
          collected.push(row);
        }
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor !== null && pages < MAX_PAGES);
      publish(collected);
      setPartial(cursor !== null);
      setLoaded(true);
    } catch (caught) {
      if (generation !== requestGeneration.current) return;
      if (isTerminalAuthError(caught)) onAuthenticationFailure();
      else setError(safeErrorMessage(caught));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, [onAuthenticationFailure, publish]);

  useEffect(() => {
    void load();
    return () => { requestGeneration.current += 1; };
  }, [load, refreshGeneration]);

  const changeTab = (next: MineTab): void => {
    setTab(next);
    // replaceState: the shell keys the view on the hash, so a hash write
    // would remount (and refetch) for what is only a local filter.
    const hash = mineHashForTab(next);
    if (location.hash !== hash) history.replaceState(history.state ?? null, "", hash);
  };

  const changeStatus = (id: number, status: WorkStatus): void => {
    const previous = rowsRef.current.find((row) => row.item.id === id);
    if (previous === undefined) return;
    publish(rowsRef.current.map((row) => row.item.id === id ? { ...row, item: { ...row.item, status } } : row));
    mineApi.updateItem(id, { status }).then(
      () => toast.success(`#${id} moved to ${STATUS_LABELS[status]}`),
      (caught: unknown) => {
        if (isTerminalAuthError(caught)) { onAuthenticationFailure(); return; }
        publish(rowsRef.current.map((row) => row.item.id === id && row.item.status === status ? previous : row));
        toast.error(`Could not update #${id}`, safeErrorMessage(caught));
      },
    );
  };

  const today = localToday();
  const groups = useMemo(() => groupMineRows(rows, tab, today), [rows, tab, today]);
  const counts = mineTabCounts(rows);
  const me = directory.me;
  const showSkeleton = loading && !loaded;

  return (
    <div class="page mine-view">
      <div class="page-header">
        <div class="page-header-title mine-heading">
          {me !== null ? <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="md" /> : null}
          <div>
            <h1>My work</h1>
            <p>{me !== null ? <>Assigned to or mentioning <strong>{me.name}</strong></> : "Items assigned to you or mentioning you"}</p>
          </div>
        </div>
        <div class="page-header-actions">
          <Button size="sm" icon="plus" onClick={() => openCreateItem(me !== null ? { assigneeId: me.id } : {})}>New item</Button>
        </div>
      </div>
      <div class="page-toolbar mine-toolbar">
        <TabsList<MineTab>
          label="Filter my work"
          idPrefix="mine-tab"
          value={tab}
          onChange={changeTab}
          items={[
            { value: "open", label: "Open", ...(loaded ? { count: counts.open } : {}) },
            { value: "done", label: "Done", ...(loaded ? { count: counts.done } : {}) },
            { value: "all", label: "All", ...(loaded ? { count: counts.all } : {}) },
          ]}
        />
        {loading && loaded ? <span class="mine-refreshing" aria-hidden="true"><Icon name="loader" size={14} class="ui-spin" /></span> : null}
      </div>
      <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{loading ? (loaded ? "Refreshing your work…" : "Loading your work…") : ""}</p>

      <div class="page-body mine-body">
        {error !== "" ? (
          <div class="error-banner mine-error" role="alert">
            <Icon name="alert" size={16} />
            <span>Could not load your work: {error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
          </div>
        ) : null}

        {showSkeleton ? <LoadingRows /> : null}

        {!showSkeleton && error === "" && groups.length === 0 ? (
          tab === "done" ? (
            <EmptyState icon="check" title="Nothing finished yet" description="Work you complete shows up here." class="mine-empty" />
          ) : (
            <EmptyState
              icon="inbox"
              title="Nothing on your plate"
              description="Nothing is assigned to you and nobody has mentioned you. Pick something up from the backlog."
              action={<LinkButton href="#/backlog" variant="outline" size="sm" icon="backlog">Browse backlog</LinkButton>}
              class="mine-empty"
            />
          )
        ) : null}

        {groups.map((group) => (
          <section key={group.status} class="mine-group" aria-labelledby={`mine-group-${group.status}`}>
            <h2 id={`mine-group-${group.status}`} class="mine-group-header">
              <StatusIcon status={group.status} />
              <span>{STATUS_LABELS[group.status]}</span>
              <span class="mine-group-count">{group.rows.length}</span>
            </h2>
            <ul class="mine-list">
              {group.rows.map((row) => <MineRowItem key={row.item.id} row={row} directory={directory} onStatus={changeStatus} />)}
            </ul>
          </section>
        ))}

        {partial ? <p class="mine-partial">Showing your {rows.length} most recently updated items.</p> : null}
      </div>
    </div>
  );
}
