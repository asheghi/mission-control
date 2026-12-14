import { useEffect, useRef } from "preact/hooks";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Button } from "../../../ui/primitives/Button";
import { EmptyState } from "../../../ui/primitives/EmptyState";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { hasActiveListFilters } from "../filters/hasActiveListFilters";
import type { ListState } from "../types";
import { ItemRow } from "./ItemRow";
import { SkeletonRows } from "./SkeletonRows";

const COLUMN_COUNT = 9;

export function ItemTable({ list, onCreate }: { list: ListState; onCreate: () => void }) {
  const directory = useDirectory();
  const selectAllRef = useRef<HTMLInputElement>(null);
  const hasFilters = hasActiveListFilters(list.filters) || list.searchDraft.trim() !== "";
  const allSelected = list.items.length > 0 && list.items.every((item) => list.selected.has(item.id));
  const someSelected = list.items.some((item) => list.selected.has(item.id));
  useEffect(() => {
    if (selectAllRef.current !== null) selectAllRef.current.indeterminate = someSelected && !allSelected;
  }, [allSelected, someSelected]);

  return (
    <div class="list-table-scroller wl-table-wrap" role="region" aria-label="Work items table" aria-busy={list.loading}>
      <table class="list-table wl-table">
        <caption class="sr-only">Filtered work items</caption>
        <thead>
          <tr>
            <th class="cell-check wl-col-check" scope="col">
              <input
                ref={selectAllRef}
                type="checkbox"
                class="ui-checkbox"
                name="select-all-loaded-items"
                aria-label="Select all loaded work items"
                checked={allSelected}
                disabled={list.bulkBusy || list.items.length === 0}
                onChange={(event) => list.toggleAll(event.currentTarget.checked)}
              />
            </th>
            <th scope="col" class="wl-col-id">ID</th>
            <th scope="col" class="wl-col-title">Title</th>
            <th scope="col" class="wl-col-status">Status</th>
            <th scope="col" class="wl-col-priority"><span class="wl-th-icon" title="Priority"><PriorityIcon priority={1} /></span><span class="sr-only">Priority</span></th>
            <th scope="col" class="wl-col-assignee">Assignee</th>
            <th scope="col" class="wl-col-due">Due</th>
            <th scope="col" class="wl-col-estimate"><span title="Estimate (points)">Est.</span></th>
            <th scope="col" class="wl-col-updated">Updated</th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((item) => <ItemRow key={item.id} item={item} list={list} directory={directory} />)}
          {list.loading && list.items.length === 0 ? <SkeletonRows /> : null}
          {!list.loading && list.items.length === 0 && list.error === "" ? (
            <tr class="list-empty-row wl-empty-row">
              <td colSpan={COLUMN_COUNT}>
                {hasFilters ? (
                  <EmptyState
                    icon="filter"
                    title="No work items match these filters"
                    description="Try a different search, or reset the filters to see everything."
                    action={<Button variant="outline" size="sm" icon="x" onClick={list.clearFilters}>Reset filters</Button>}
                  />
                ) : (
                  <EmptyState
                    icon="inbox"
                    title="No work items yet"
                    description="Everything on the board shows up here. Create the first item to get started."
                    action={<Button size="sm" icon="plus" onClick={onCreate}>New item</Button>}
                  />
                )}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
