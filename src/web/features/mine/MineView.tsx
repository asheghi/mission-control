// My work — a personal inbox: everything assigned to or mentioning the
// signed-in participant, grouped by status, urgent and overdue work first.
import { useMemo, useState } from "preact/hooks";
import { localToday } from "../../lib/dates/localToday";
import { useDirectory } from "../../lib/directory/useDirectory";
import type { ViewComponentProps } from "../../shell/types";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/icons/Icon";
import { TabsList } from "../../ui/primitives/TabsList";
import { groupMineRows } from "./data/groupMineRows";
import { mineHashForTab } from "./data/mineHashForTab";
import { mineTabCounts } from "./data/mineTabCounts";
import { mineTabFromHash } from "./data/mineTabFromHash";
import { useChangeStatus } from "./hooks/useChangeStatus";
import { useMineWork } from "./hooks/useMineWork";
import { LoadingRows } from "./LoadingRows";
import { MineEmpty } from "./MineEmpty";
import { MineGroupList } from "./MineGroupList";
import { MineHeader } from "./MineHeader";
import type { MineTab } from "./types";

export function MineView({ refreshGeneration, onAuthenticationFailure }: ViewComponentProps) {
  const directory = useDirectory();
  const [tab, setTab] = useState<MineTab>(() => mineTabFromHash(location.hash));
  const { rows, loading, loaded, partial, error, load, publish, rowsRef } = useMineWork(refreshGeneration, onAuthenticationFailure);
  const changeStatus = useChangeStatus(rowsRef, publish, onAuthenticationFailure);

  const changeTab = (next: MineTab): void => {
    setTab(next);
    // replaceState: the shell keys the view on the hash, so a hash write
    // would remount (and refetch) for what is only a local filter.
    const hash = mineHashForTab(next);
    if (location.hash !== hash) history.replaceState(history.state ?? null, "", hash);
  };

  const today = localToday();
  const groups = useMemo(() => groupMineRows(rows, tab, today), [rows, tab, today]);
  const counts = mineTabCounts(rows);
  const showSkeleton = loading && !loaded;

  return (
    <div class="page mine-view">
      <MineHeader />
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

        {!showSkeleton && error === "" && groups.length === 0 ? <MineEmpty tab={tab} /> : null}

        <MineGroupList groups={groups} directory={directory} onStatus={changeStatus} />

        {partial ? <p class="mine-partial">Showing your {rows.length} most recently updated items.</p> : null}
      </div>
    </div>
  );
}
