import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { Popover } from "../../../ui/overlays/Popover";
import { LIST_COLUMNS } from "../columns/LIST_COLUMNS";
import type { ColumnVisibility } from "../columns/types";

/** shadcn's data-table "View" menu: show or hide the optional columns. */
export function ColumnsMenu({ columns }: { columns: ColumnVisibility }) {
  return (
    <Popover
      role="dialog"
      align="end"
      width={200}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return <Button variant="outline" size="sm" icon="eye" class="wl-columns-trigger" elementRef={ref} {...rest}>Columns</Button>;
      }}
    >
      <div class="wl-columns">
        <p class="wl-date-heading">Show columns</p>
        {LIST_COLUMNS.map((column) => (
          <label key={column.id} class="wl-column-option">
            <input type="checkbox" class="ui-checkbox" name={`column-${column.id}`} checked={columns.visible.has(column.id)} onChange={() => columns.toggle(column.id)} />
            <span>{column.label}</span>
          </label>
        ))}
        <button type="button" class="ui-command-create wl-facet-clear" onClick={columns.reset}>
          <Icon name="x" size={14} /> Reset columns
        </button>
      </div>
    </Popover>
  );
}
