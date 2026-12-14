import type { RefObject } from "preact";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Icon } from "../../../ui/icons/Icon";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { backlogItemLabel } from "../moves/backlogItemLabel";
import type { BacklogGroup, BacklogItem } from "../types";
import { backlogRowDomId } from "./backlogRowDomId";
import { ProgressRing } from "./ProgressRing";
import type { DragState } from "./rowTypes";
import { subTaskCount } from "./subTaskCount";

interface RowMainCellProps {
  readonly item: BacklogItem;
  readonly childGroups: readonly BacklogGroup[];
  readonly depth: number;
  readonly isExpanded: boolean;
  readonly done: number;
  readonly total: number;
  readonly showProgress: boolean;
  readonly rowRef: RefObject<HTMLTableRowElement>;
  readonly onToggle: (id: number) => void;
  readonly onDragStateChange: (state: DragState | null) => void;
}

/** The title cell: drag handle, disclosure, identity, and counters. */
export function RowMainCell({ item, childGroups, depth, isExpanded, done, total, showProgress, rowRef, onToggle, onDragStateChange }: RowMainCellProps) {
  const hasChildren = childGroups.length > 0;
  return (
    <td class="backlog-item-cell bl-cell-main" data-label="Item">
      <div class="backlog-item-title bl-main">
        {/* The handle is a focusable, labelled control rather than a
            decorative grip: dragging is one way to move a row, and the row
            menu and Alt+Arrow keys are the other. */}
        <span
          class="backlog-drag-handle bl-handle"
          role="button"
          tabIndex={0}
          draggable
          data-focus-key="handle"
          aria-label={`Drag ${backlogItemLabel(item)} to reorder it, or press Alt and an arrow key`}
          title="Drag to reorder · Alt+↑↓ to move · Alt+←→ to outdent/indent"
          onDragStart={(event) => {
            event.dataTransfer?.setData("text/plain", String(item.id));
            if (event.dataTransfer !== null) event.dataTransfer.effectAllowed = "move";
            onDragStateChange({ itemId: item.id, rowId: null, nested: false });
          }}
          onDragEnd={() => onDragStateChange(null)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            // Enter on the handle opens the row's menu, where every move is
            // listed with its keyboard shortcut.
            rowRef.current?.querySelector<HTMLButtonElement>(".bl-row-menu")?.click();
          }}
        >
          <Icon name="grip" size={14} />
        </span>
        {Array.from({ length: depth - 1 }, (_, index) => <span class="bl-indent" key={index} aria-hidden="true" />)}
        {hasChildren ? (
          <button
            class="backlog-toggle bl-toggle"
            type="button"
            aria-expanded={isExpanded}
            /* Names the rows this disclosure reveals — one id per direct
               child, since each row is its own region once the tree is a
               flat list of sibling rows. */
            aria-controls={isExpanded ? childGroups.map((child) => backlogRowDomId(child.item.id)).join(" ") : undefined}
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.title} (${subTaskCount(childGroups.length)})`}
            onClick={() => onToggle(item.id)}
          >
            <Icon name="chevronRight" size={14} />
          </button>
        ) : <span class="bl-toggle-spacer" aria-hidden="true" />}
        <TypeIcon type={item.type} />
        <span class="bl-id">#{item.id}</span>
        <a class="bl-title" href={`#/item/${item.id}`} data-focus-key="title" title={item.title}>{item.title}</a>
        {showProgress && total > 0 ? <ProgressRing done={done} total={total} /> : hasChildren ? (
          <span class="bl-child-count" title={subTaskCount(childGroups.length)} aria-hidden="true">
            <Icon name="layers" size={12} />{childGroups.length}
          </span>
        ) : null}
        {item.commentCount > 0 ? (
          <span class="bl-comments" title={`${item.commentCount} comment${item.commentCount === 1 ? "" : "s"}`}>
            <Icon name="message" size={12} />{item.commentCount}
          </span>
        ) : null}
        <span class="sr-only">{WORK_ITEM_TYPE_LABELS[item.type]}, {STATUS_LABELS[item.status]}, priority {PRIORITY_LABELS[item.priority]}</span>
      </div>
    </td>
  );
}
