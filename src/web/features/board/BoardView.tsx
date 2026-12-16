import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import type { WorkStatus } from "../../../domain/types";
import { openCreateItem } from "../../lib/bus/openCreateItem";
import { useDirectory } from "../../lib/directory/useDirectory";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/icons/Icon";
import { toast } from "../../ui/toast/toast";
import { BoardToolbar } from "./BoardToolbar";
import { BOARD_STATUSES } from "./boardStatuses";
import { StatusColumn } from "./components/StatusColumn";
import { EMPTY_FILTERS } from "./filters/EMPTY_FILTERS";
import { filterBoardItems } from "./filters/filterBoardItems";
import { filtersActive } from "./filters/filtersActive";
import type { BoardFilters } from "./filters/types";
import { useBoard } from "./hooks/useBoard";
import { StatusSwitcher } from "./StatusSwitcher";
import type { BoardFocusTarget, BoardItem, BoardItemPatch, BoardViewProps } from "./types";
import { useBoardFocus } from "./useBoardFocus";

const openCount = (items: readonly BoardItem[]): number => items.filter((item) => item.status !== "done").length;

export function BoardView(props: BoardViewProps) {
  const board = useBoard(props);
  const directory = useDirectory();
  const boardRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<WorkStatus | null>(null);
  const [mobileStatus, setMobileStatus] = useState<WorkStatus>(BOARD_STATUSES[0]);
  const [filters, setFilters] = useState<BoardFilters>(EMPTY_FILTERS);

  const setFilter = <K extends keyof BoardFilters>(key: K, value: BoardFilters[K]): void => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const filtering = filtersActive(filters);
  const visibleItems = useMemo(
    () => filtering ? filterBoardItems(board.items, filters, directory.me?.id ?? null) : board.items,
    [board.items, filters, filtering, directory.me],
  );

  const moveItem = useCallback((id: number, status: WorkStatus, focusTarget?: BoardFocusTarget): void => {
    if (focusTarget !== undefined && window.innerWidth <= 640) setMobileStatus(status);
    board.moveItem(id, status, focusTarget);
  }, [board.moveItem]);

  const updateItem = useCallback((item: BoardItem, patch: BoardItemPatch, wire: Record<string, unknown>): void => {
    board.updateItem(item.id, patch, wire).catch((caught: unknown) => {
      toast.error(`Could not update #${item.id}`, caught instanceof Error && caught.message !== "" ? caught.message : undefined);
    });
  }, [board.updateItem]);

  useBoardFocus(boardRef, board.focusRequest, board.items, mobileStatus, setMobileStatus);

  const displayedDraggingId = draggingId !== null && board.items.some((item) => item.id === draggingId)
    ? draggingId
    : null;
  const empty = !board.loading && board.items.length === 0;
  const boardStatus = board.loading
    ? "Loading board…"
    : board.error || board.notice || (empty ? "No work items yet. Add one in any column." : "");

  return (
    <div class="page board-view bd">
      <div class="page-header">
        <div class="page-header-title">
          <h1>Board</h1>
          {board.loading ? null : (
            <span class="bd-total">{filtering ? `${openCount(visibleItems)} of ${openCount(board.items)}` : openCount(board.items)} open</span>
          )}
        </div>
        <div class="page-header-actions">
          <span class="bd-hint" aria-hidden="true">Focus a card title and press ← → to move it</span>
          <Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>
        </div>
      </div>

      <BoardToolbar filters={filters} filtering={filtering} onFilter={setFilter} onReset={setFilters} />

      <div class="page-body bd-body">
        <div class="board-status sr-only" role="status" aria-live="polite" aria-atomic="true">{boardStatus}</div>

        {board.error !== "" ? (
          <div class="bd-alert" role="alert">
            <Icon name="alert" size={16} />
            <span class="bd-alert-text">{board.error}</span>
            <Button variant="outline" size="sm" onClick={board.refresh}>Retry</Button>
          </div>
        ) : null}

        <StatusSwitcher items={visibleItems} active={mobileStatus} onSelect={setMobileStatus} />

        <div class="board bd-board" ref={boardRef} aria-busy={board.loading} data-mobile-status={mobileStatus}>
          {BOARD_STATUSES.map((status) => (
            <StatusColumn
              key={status}
              status={status}
              loading={board.loading}
              items={visibleItems.filter((item) => item.status === status)}
              totalCount={board.items.filter((item) => item.status === status).length}
              filtered={filtering}
              more={status === "done" && board.moreDone}
              onShowMore={board.showMoreDone}
              movingItems={board.movingItems}
              quickAddBusy={board.quickAddBusy.has(status)}
              draggingId={displayedDraggingId}
              dropTarget={dropTarget === status}
              onMove={moveItem}
              onUpdate={updateItem}
              onAdd={board.addItem}
              onDragStart={setDraggingId}
              onDragEnd={() => {
                setDraggingId(null);
                setDropTarget(null);
              }}
              onDropTarget={setDropTarget}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
