import { useDirectory } from "../../lib/directory/useDirectory";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/icons/Icon";
import { AssigneeFilterMenu } from "./filters/AssigneeFilterMenu";
import { EMPTY_FILTERS } from "./filters/EMPTY_FILTERS";
import { LabelFilterMenu } from "./filters/LabelFilterMenu";
import { TypeFilterMenu } from "./filters/TypeFilterMenu";
import type { BoardFilters } from "./filters/types";

interface BoardToolbarProps {
  filters: BoardFilters;
  filtering: boolean;
  onFilter: <K extends keyof BoardFilters>(key: K, value: BoardFilters[K]) => void;
  onReset: (filters: BoardFilters) => void;
}

export function BoardToolbar({ filters, filtering, onFilter, onReset }: BoardToolbarProps) {
  const directory = useDirectory();
  return (
    <div class="page-toolbar bd-toolbar" role="search" aria-label="Filter the board">
      <label class="bd-search">
        <Icon name="search" size={14} />
        <span class="sr-only">Search cards</span>
        <input
          type="search"
          placeholder="Filter cards…"
          value={filters.query}
          autoComplete="off"
          onInput={(event) => onFilter("query", event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && filters.query !== "") {
              event.preventDefault();
              onFilter("query", "");
            }
          }}
        />
      </label>
      <AssigneeFilterMenu value={filters.assignee} directory={directory} onChange={(value) => onFilter("assignee", value)} />
      <TypeFilterMenu value={filters.type} onChange={(value) => onFilter("type", value)} />
      <LabelFilterMenu value={filters.label} directory={directory} onChange={(value) => onFilter("label", value)} />
      {filtering ? (
        <Button variant="ghost" size="sm" icon="x" onClick={() => onReset(EMPTY_FILTERS)}>Clear</Button>
      ) : null}
    </div>
  );
}
