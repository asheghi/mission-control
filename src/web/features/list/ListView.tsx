import { openCreateItem } from "../../lib/bus/openCreateItem";
import type { CreateItemDefaults } from "../../lib/bus/createItemDefaults";
import { Button } from "../../ui/primitives/Button";
import type { Priority } from "../../../domain/types";
import { useColumnVisibility } from "./columns/useColumnVisibility";
import { BulkActionBar } from "./components/BulkActionBar";
import { ItemTable } from "./components/ItemTable";
import { ListToolbar } from "./components/ListToolbar";
import { LIST_ERRORS } from "./hooks/LIST_ERRORS";
import { useList } from "./hooks/useList";
import { itemCount } from "./itemCount";
import type { ListFilters, ListViewProps } from "./types";

function loadedItemCount(count: number): string {
  return count === 1 ? "1 item loaded" : `${count} items loaded`;
}

/** Prefill the create dialog from the active filters, so a new item lands in view. */
function createDefaults(filters: ListFilters): CreateItemDefaults {
  const defaults: { -readonly [K in keyof CreateItemDefaults]: CreateItemDefaults[K] } = {};
  // Only a single picked status/type is a default; a multi-pick is ambiguous.
  if (filters.status === "todo" || filters.status === "doing" || filters.status === "blocked") defaults.status = filters.status;
  if (filters.type === "feature" || filters.type === "user_story" || filters.type === "bug") defaults.type = filters.type;
  if (/^[0-3]$/.test(filters.priority)) defaults.priority = Number(filters.priority) as Priority;
  if (/^\d+$/.test(filters.assignee)) defaults.assigneeId = Number(filters.assignee);
  return defaults;
}

export function ListView(props: ListViewProps) {
  const list = useList(props);
  const columns = useColumnVisibility();
  const status = list.bulkBusy
    ? `Updating ${itemCount(list.selected.size)}…`
    : list.loading
      ? (list.items.length === 0 ? "Loading work items…" : "Refreshing work items…")
      : list.loadingMore
        ? "Loading more work items…"
        : list.notice;
  const create = () => openCreateItem(createDefaults(list.filters));
  const countLabel = list.loading && list.items.length === 0
    ? null
    : `${list.items.length}${list.canLoadMore ? "+" : ""}`;

  return (
    <div class="page list-view wl">
      <div class="page-header">
        <div class="page-header-title">
          <h1>All work</h1>
          {countLabel !== null ? <span class="wl-count" title={list.canLoadMore ? "More items are available" : undefined}>{countLabel}</span> : null}
        </div>
        <div class="page-header-actions">
          <Button variant="outline" size="sm" icon="download" loading={list.exporting} onClick={list.exportCsv}>
            Export CSV
          </Button>
          <Button size="sm" icon="plus" onClick={create}>New item</Button>
        </div>
      </div>

      <ListToolbar list={list} columns={columns} />
      <div class="list-status sr-only" role="status" aria-live="polite" aria-atomic="true">{status}</div>

      <div class="page-body wl-body">
        {list.error !== "" ? (
          <div class="wl-alert" role="alert">
            <span class="wl-alert-icon" aria-hidden="true">!</span>
            <span class="wl-alert-text">{list.error}</span>
            <Button variant="outline" size="sm" disabled={list.bulkBusy} onClick={list.retry}>Retry</Button>
          </div>
        ) : null}
        {list.notice === LIST_ERRORS.filter ? <p class="wl-notice">{list.notice}</p> : null}

        <ItemTable list={list} onCreate={create} columns={columns.visible} />

        {list.items.length > 0 ? (
          <div class="list-footer wl-footer">
            <span class="muted">{loadedItemCount(list.items.length)}</span>
            {list.canLoadMore ? (
              <Button variant="outline" size="sm" loading={list.loadingMore} disabled={list.loading || list.bulkBusy} onClick={list.loadMore}>
                Load more
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <BulkActionBar list={list} />
    </div>
  );
}
