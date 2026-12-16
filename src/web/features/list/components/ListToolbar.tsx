import { useRef } from "preact/hooks";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PRIORITY_ORDER } from "../../../ui/work/priorityOrder";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { STATUS_ORDER } from "../../../ui/work/statusOrder";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { TYPE_ORDER } from "../../../ui/work/typeOrder";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import type { ColumnVisibility } from "../columns/types";
import { hasActiveListFilters } from "../filters/hasActiveListFilters";
import type { ListState } from "../types";
import { assigneeOptions } from "./assigneeOptions";
import { ColumnsMenu } from "./ColumnsMenu";
import { DateFacetFilter } from "./DateFacetFilter";
import { FacetedFilter } from "./FacetedFilter";
import { SavedViewsMenu } from "./SavedViewsMenu";
import { useSlashToFocus } from "./useSlashToFocus";

export function ListToolbar({ list, columns }: { list: ListState; columns: ColumnVisibility }) {
  const directory = useDirectory();
  const searchRef = useRef<HTMLInputElement>(null);
  const active = hasActiveListFilters(list.filters) || list.searchDraft.trim() !== "";
  const disabled = list.bulkBusy;
  useSlashToFocus(searchRef);

  return (
    <div class="page-toolbar list-toolbar wl-toolbar" role="search" aria-label="Filter work items">
      <label class="wl-search">
        <Icon name="search" size={15} class="wl-search-icon" />
        <span class="sr-only">Search titles, descriptions, and IDs</span>
        <Input
          elementRef={searchRef}
          type="search"
          name="title-search"
          autoComplete="off"
          class="search-field"
          value={list.searchDraft}
          disabled={disabled}
          placeholder="Search title, text, or #id…"
          onInput={(event) => list.setSearchDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && list.searchDraft !== "") {
              event.stopPropagation();
              list.setFilter("q", "");
            }
          }}
        />
      </label>
      <div class="wl-facets">
        <FacetedFilter
          facet="status"
          title="Status"
          multiple
          value={list.filters.status}
          disabled={disabled}
          onChange={(value) => list.setFilter("status", value)}
          options={STATUS_ORDER.map((status) => ({ value: status, label: STATUS_LABELS[status], icon: <StatusIcon status={status} /> }))}
        />
        <FacetedFilter
          facet="type"
          title="Type"
          multiple
          value={list.filters.type}
          disabled={disabled}
          onChange={(value) => list.setFilter("type", value)}
          options={TYPE_ORDER.map((type) => ({ value: type, label: WORK_ITEM_TYPE_LABELS[type], icon: <TypeIcon type={type} /> }))}
        />
        <FacetedFilter
          facet="priority"
          title="Priority"
          multiple
          value={list.filters.priority}
          disabled={disabled}
          onChange={(value) => list.setFilter("priority", value)}
          options={PRIORITY_ORDER.map((priority) => ({ value: String(priority), label: PRIORITY_LABELS[priority], icon: <PriorityIcon priority={priority} /> }))}
        />
        <FacetedFilter
          facet="assignee"
          title="Assignee"
          value={list.filters.assignee}
          disabled={disabled}
          onChange={(value) => list.setFilter("assignee", value)}
          options={assigneeOptions(directory)}
        />
        <FacetedFilter
          facet="label"
          title="Label"
          value={list.filters.label}
          disabled={disabled}
          onChange={(value) => list.setFilter("label", value)}
          options={directory.labels.map((label) => ({
            value: label.name,
            label: label.name,
            icon: <span class="label-dot" style={`background:${label.color}`} />,
          }))}
        />
        <DateFacetFilter field="due" title="Due" value={list.filters.due} disabled={disabled} onChange={(value) => list.setFilter("due", value)} />
        <DateFacetFilter field="created" title="Created" value={list.filters.created} disabled={disabled} onChange={(value) => list.setFilter("created", value)} />
        <DateFacetFilter field="updated" title="Updated" value={list.filters.updated} disabled={disabled} onChange={(value) => list.setFilter("updated", value)} />
        {active ? (
          <Button variant="ghost" size="sm" class="clear-filters wl-reset" iconRight="x" disabled={disabled} onClick={list.clearFilters}>
            Reset
          </Button>
        ) : null}
      </div>
      <div class="wl-toolbar-end">
        <SavedViewsMenu list={list} />
        <ColumnsMenu columns={columns} />
      </div>
    </div>
  );
}
