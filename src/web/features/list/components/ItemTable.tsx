import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Button } from "../../../ui/primitives/Button";
import { EmptyState } from "../../../ui/primitives/EmptyState";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { hasActiveListFilters } from "../filters/hasActiveListFilters";
import type { ListState } from "../types";
import { LIST_COLUMNS } from "../columns/LIST_COLUMNS";
import type { ListColumnId } from "../columns/types";
import { ItemRow } from "./ItemRow";
import { SkeletonRows } from "./SkeletonRows";
import { SortableHeader } from "./SortableHeader";

export function ItemTable({ list, onCreate, columns }: { list: ListState; onCreate: () => void; columns: ReadonlySet<ListColumnId> }) {
  const onSort = (sort: string): void => list.setFilter("sort", sort);
  // Labels render inside the title cell, so they add no column of their own.
  const columnCount = 2 + LIST_COLUMNS.filter((column) => column.id !== "labels" && columns.has(column.id)).length;
  const header = (id: ListColumnId, glyph?: ComponentChildren) => {
    const column = LIST_COLUMNS.find((entry) => entry.id === id);
    if (column?.sort === undefined || !columns.has(id)) return null;
    return (
      <SortableHeader
        class={`wl-col-${id}`}
        label={column.label}
        field={column.sort}
        firstDescending={column.firstDescending === true}
        sort={list.filters.sort}
        onSort={onSort}
        disabled={list.bulkBusy}
      >
        {glyph}
      </SortableHeader>
    );
  };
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
            {header("id")}
            <SortableHeader class="wl-col-title" label="Title" field="title" sort={list.filters.sort} onSort={onSort} disabled={list.bulkBusy} />
            {header("type")}
            {header("status")}
            {header("priority", <span class="wl-th-icon" title="Priority"><PriorityIcon priority={1} /></span>)}
            {header("assignee")}
            {header("due")}
            {header("estimate", <span title="Estimate (points)">Est.</span>)}
            {header("created")}
            {header("updated")}
          </tr>
        </thead>
        <tbody>
          {list.items.map((item) => <ItemRow key={item.id} item={item} list={list} directory={directory} columns={columns} />)}
          {list.loading && list.items.length === 0 ? <SkeletonRows columns={columns} /> : null}
          {!list.loading && list.items.length === 0 && list.error === "" ? (
            <tr class="list-empty-row wl-empty-row">
              <td colSpan={columnCount}>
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
