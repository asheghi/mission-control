import { useEffect, useRef } from "preact/hooks";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Button } from "../../../ui/primitives/Button";
import { cn } from "../../../ui/primitives/cn";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { STATUS_ORDER } from "../../../ui/work/statusOrder";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { TYPE_ORDER } from "../../../ui/work/typeOrder";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { hasActiveListFilters } from "../filters/hasActiveListFilters";
import type { ListState } from "../types";
import { FacetedFilter } from "./FacetedFilter";
import type { FacetOption } from "./types";
export function ListToolbar({ list }: { list: ListState }) {
  const directory = useDirectory();
  const searchRef = useRef<HTMLInputElement>(null);
  const active = hasActiveListFilters(list.filters) || list.searchDraft.trim() !== "";
  const disabled = list.bulkBusy;

  // "/" focuses search, as in most data tables (never while typing elsewhere).
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target !== null && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const me = directory.me;
  const assigneeOptions: FacetOption[] = [
    ...(me !== null ? [{
      value: String(me.id),
      label: `Me (${me.name})`,
      keywords: "me mine myself",
      icon: <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="xs" />,
    }] : []),
    { value: "unassigned", label: "Unassigned", keywords: "none nobody", icon: <span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span> },
    ...directory.participants
      .filter((participant) => participant.id !== me?.id)
      .map((participant) => ({
        value: String(participant.id),
        label: participant.name,
        keywords: participant.kind,
        group: participant.kind === "agent" ? "Agents" : "People",
        icon: <Avatar name={participant.name} kind={participant.kind} color={participant.avatarColor} size="xs" />,
      })),
  ];

  return (
    <div class="page-toolbar list-toolbar wl-toolbar" role="search" aria-label="Filter work items">
      <label class="wl-search">
        <Icon name="search" size={15} class="wl-search-icon" />
        <span class="sr-only">Search titles</span>
        <Input
          elementRef={searchRef}
          type="search"
          name="title-search"
          autoComplete="off"
          class="search-field"
          value={list.searchDraft}
          disabled={disabled}
          placeholder="Filter by title…"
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
          value={list.filters.status}
          disabled={disabled}
          onChange={(value) => list.setFilter("status", value)}
          options={STATUS_ORDER.map((status) => ({ value: status, label: STATUS_LABELS[status], icon: <StatusIcon status={status} /> }))}
        />
        <FacetedFilter
          facet="type"
          title="Type"
          value={list.filters.type}
          disabled={disabled}
          onChange={(value) => list.setFilter("type", value)}
          options={TYPE_ORDER.map((type) => ({ value: type, label: WORK_ITEM_TYPE_LABELS[type], icon: <TypeIcon type={type} /> }))}
        />
        <FacetedFilter
          facet="assignee"
          title="Assignee"
          value={list.filters.assignee}
          disabled={disabled}
          onChange={(value) => list.setFilter("assignee", value)}
          options={assigneeOptions}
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
        <button
          type="button"
          class={cn("wl-facet", "wl-toggle", list.filters.due === "overdue" && "is-active")}
          data-facet="due"
          aria-pressed={list.filters.due === "overdue"}
          disabled={disabled}
          title="Unfinished work due before today"
          onClick={() => list.setFilter("due", list.filters.due === "overdue" ? "" : "overdue")}
        >
          <Icon name="clock" size={14} />
          <span>Overdue</span>
        </button>
        {active ? (
          <Button variant="ghost" size="sm" class="clear-filters wl-reset" iconRight="x" disabled={disabled} onClick={list.clearFilters}>
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
}
