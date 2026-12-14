import { useRef } from "preact/hooks";
import { cn } from "../../../ui/primitives/cn";
import { backlogMoveActions } from "../moves/backlogMoveActions";
import { displayLevel } from "../moves/displayLevel";
import { isDroppableRow } from "../moves/isDroppableRow";
import { backlogRowDomId } from "./backlogRowDomId";
import { RowMainCell } from "./RowMainCell";
import { RowMenu } from "./RowMenu";
import { RowProperties } from "./RowProperties";
import type { BacklogRowsProps } from "./rowTypes";
import { useRowDnd } from "./useRowDnd";

export function BacklogRows(props: BacklogRowsProps) {
  const { node, level, expanded, targets, dragging, busy, optimisticId, doneCounts, onToggle, onMove, onRefuse, onDragStateChange } = props;
  const { item, children } = node;
  const hasChildren = children.length > 0;
  const isExpanded = hasChildren && expanded.has(item.id);
  const actions = backlogMoveActions(targets, item);
  const isDragging = dragging?.itemId === item.id;
  const isDropRow = dragging !== null && dragging.rowId === item.id && isDroppableRow(targets, dragging.itemId, item.id);
  const rowRef = useRef<HTMLTableRowElement>(null);
  const done = doneCounts?.get(item.id) ?? 0;
  const dnd = useRowDnd({ item, targets, actions, dragging, busy, rowRef, onMove, onRefuse, onDragStateChange });

  return (
    <>
      <tr
        ref={rowRef}
        id={level > 1 ? backlogRowDomId(item.id) : undefined}
        class={cn(
          "bl-row",
          level === 1 ? "backlog-root-row" : "backlog-child-row",
          isDragging && "backlog-dragging",
          isDropRow && (dragging.nested ? "backdrop-into" : "backdrop-before"),
          optimisticId === item.id && "backlog-optimistic",
        )}
        aria-level={level}
        data-row-id={String(item.id)}
        onKeyDown={dnd.onKeyDown}
        onDragOver={dnd.onDragOver}
        onDragLeave={dnd.onDragLeave}
        onDrop={dnd.onDrop}
      >
        <RowMainCell
          item={item}
          childGroups={children}
          depth={displayLevel(level)}
          isExpanded={isExpanded}
          done={done}
          total={children.length + done}
          showProgress={doneCounts !== null}
          rowRef={rowRef}
          onToggle={onToggle}
          onDragStateChange={onDragStateChange}
        />
        <RowProperties item={item} onUpdate={props.onUpdate} />
        <td class="bl-cell bl-cell-icon bl-cell-actions" data-label="Actions">
          <RowMenu item={item} actions={actions} hasChildren={hasChildren} busy={busy} onMove={onMove} onDelete={props.onDelete} />
        </td>
      </tr>
      {/* Child rows are plain siblings of their parent inside the one
          <tbody>. A <tbody> nested inside a <tbody> is invalid HTML, and
          browsers lay such a group's rows out with their own column widths —
          which is how the child rows once ended up as a misaligned sub-table
          instead of rows of the one shared grid. */}
      {isExpanded ? children.map((child) => (
        <BacklogRows key={child.item.id} {...props} node={child} level={level + 1} />
      )) : null}
    </>
  );
}
