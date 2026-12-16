import { Skeleton } from "../../../ui/primitives/Skeleton";
import type { ListColumnId } from "../columns/types";

const CELL_WIDTHS: readonly [ListColumnId, string][] = [
  ["type", "4.5rem"], ["status", "5rem"], ["priority", "1.25rem"], ["assignee", "5.5rem"],
  ["due", "3.5rem"], ["estimate", "1.75rem"], ["created", "4rem"], ["updated", "4rem"],
];

export function SkeletonRows({ columns }: { columns: ReadonlySet<ListColumnId> }) {
  return (
    <>
      {[62, 48, 71, 55, 40, 66, 52, 45].map((width, index) => (
        <tr key={index} class="wl-skeleton-row" aria-hidden="true">
          <td class="wl-col-check"><Skeleton class="wl-sk-check" /></td>
          {columns.has("id") ? <td class="wl-col-id"><Skeleton style="width:1.75rem" /></td> : null}
          <td class="wl-col-title"><Skeleton style={`width:${width}%`} /></td>
          {CELL_WIDTHS.filter(([id]) => columns.has(id)).map(([id, cellWidth]) => (
            <td key={id} class={`wl-col-${id}`}><Skeleton style={`width:${cellWidth}`} /></td>
          ))}
        </tr>
      ))}
    </>
  );
}
