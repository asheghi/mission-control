import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { WorkStatus } from "../../../domain/types";
import { openCreateItem } from "../../lib/bus";
import { useDirectory } from "../../lib/directory";
import { Button, Icon, StatusIcon, cn, toast } from "../../ui";
import { StatusColumn } from "./components";
import {
  AssigneeFilterMenu,
  EMPTY_FILTERS,
  LabelFilterMenu,
  TypeFilterMenu,
  filterBoardItems,
  filtersActive,
} from "./filters";
import type { BoardFilters } from "./filters";
import { useBoard } from "./hooks";
import { BOARD_COLUMN_LABELS, BOARD_STATUSES } from "./types";
import type { BoardFocusTarget, BoardItem, BoardItemPatch, BoardViewProps } from "./types";

export function BoardView(props: BoardViewProps) {
  const board = useBoard(props);
  const directory = useDirectory();
  const boardRef = useRef<HTMLDivElement>(null);
  const acknowledgedFocusSequenceRef = useRef(0);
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

  useEffect(() => {
    const request = board.focusRequest;
    if (request === null || request.sequence === acknowledgedFocusSequenceRef.current) return;

    const item = board.items.find((candidate) => candidate.id === request.id);
    if (item === undefined) return;
    if (window.innerWidth <= 640) {
      if (mobileStatus !== request.status) {
        setMobileStatus(request.status);
        return;
      }
      if (item.status !== request.status) return;
    }

    const control = boardRef.current?.querySelector<HTMLElement>(
      `[data-id="${request.id}"] [data-focus-target="${request.target}"]`,
    );
    if (control === null || control === undefined) return;

    if (request.force || document.activeElement !== control) control.focus();
    // Acknowledge each optimistic/final request locally. Later item refreshes retain
    // the request in state but cannot take focus again after it has been consumed.
    acknowledgedFocusSequenceRef.current = request.sequence;
  }, [board.focusRequest, board.items, mobileStatus]);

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
            <span class="bd-total">{filtering ? `${visibleItems.length} of ${board.items.length}` : board.items.length} items</span>
          )}
        </div>
        <div class="page-header-actions">
          <span class="bd-hint" aria-hidden="true">Focus a card title and press ← → to move it</span>
          <Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>
        </div>
      </div>

      <div class="page-toolbar bd-toolbar" role="search" aria-label="Filter the board">
        <label class="bd-search">
          <Icon name="search" size={14} />
          <span class="sr-only">Search cards</span>
          <input
            type="search"
            placeholder="Filter cards…"
            value={filters.query}
            autoComplete="off"
            onInput={(event) => setFilter("query", event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && filters.query !== "") {
                event.preventDefault();
                setFilter("query", "");
              }
            }}
          />
        </label>
        <AssigneeFilterMenu value={filters.assignee} directory={directory} onChange={(value) => setFilter("assignee", value)} />
        <TypeFilterMenu value={filters.type} onChange={(value) => setFilter("type", value)} />
        <LabelFilterMenu value={filters.label} directory={directory} onChange={(value) => setFilter("label", value)} />
        {filtering ? (
          <Button variant="ghost" size="sm" icon="x" onClick={() => setFilters(EMPTY_FILTERS)}>Clear</Button>
        ) : null}
      </div>

      <div class="page-body bd-body">
        <div class="board-status sr-only" role="status" aria-live="polite" aria-atomic="true">{boardStatus}</div>

        {board.error !== "" ? (
          <div class="bd-alert" role="alert">
            <Icon name="alert" size={16} />
            <span class="bd-alert-text">{board.error}</span>
            <Button variant="outline" size="sm" onClick={board.refresh}>Retry</Button>
          </div>
        ) : null}

        <div class="board-status-switcher bd-switcher" role="group" aria-label="Show work by status">
          {BOARD_STATUSES.map((status) => {
            const count = visibleItems.filter((item) => item.status === status).length;
            return (
              <button
                type="button"
                class={cn("board-status-button bd-switch", mobileStatus === status && "is-active")}
                data-status={status}
                aria-pressed={mobileStatus === status}
                onClick={() => setMobileStatus(status)}
                key={status}
              >
                {BOARD_COLUMN_LABELS[status]}
                <StatusIcon status={status} size={12} />
                <span class="count" aria-label={`${count} items`}>{count}</span>
              </button>
            );
          })}
        </div>

        <div class="board bd-board" ref={boardRef} aria-busy={board.loading} data-mobile-status={mobileStatus}>
          {BOARD_STATUSES.map((status) => (
            <StatusColumn
              key={status}
              status={status}
              loading={board.loading}
              items={visibleItems.filter((item) => item.status === status)}
              totalCount={board.items.filter((item) => item.status === status).length}
              filtered={filtering}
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
