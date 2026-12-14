import { openCreateItem } from "../../lib/bus/openCreateItem";
import { Button } from "../../ui/primitives/Button";
import { EmptyState } from "../../ui/primitives/EmptyState";
import { Icon } from "../../ui/icons/Icon";
import type { BacklogViewProps } from "./types";
import { BacklogTable } from "./view/BacklogTable";
import { liveMessage } from "./view/liveMessage";
import { QuickAdd } from "./view/QuickAdd";
import { useBacklogView } from "./view/useBacklogView";

export function BacklogView(props: BacklogViewProps) {
  const { backlog, doneCounts, confirmDialog, dragging, setDragging, targets, levels, move, update, remove } = useBacklogView(props);
  const parentCount = targets.parents.size;
  const anyExpanded = backlog.expanded.size > 0;
  const empty = !backlog.loading && backlog.groups.length === 0 && backlog.error === "";

  return (
    <div class="page backlog-view bl">
      <div class="page-header">
        <div class="page-header-title">
          <h1>Backlog</h1>
          {backlog.loading && backlog.items.length === 0 ? null : (
            <span class="bl-count">{backlog.items.length} open</span>
          )}
        </div>
        <div class="page-header-actions">
          {parentCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              icon="chevronsUpDown"
              onClick={() => backlog.setAllExpanded(!anyExpanded)}
            >
              {anyExpanded ? "Collapse all" : "Expand all"}
            </Button>
          ) : null}
          <Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>
        </div>
      </div>

      <div class="page-body bl-body">
        <div class="backlog-status sr-only" role="status" aria-live="polite" aria-atomic="true">{liveMessage(backlog)}</div>
        {backlog.moveAttempt === null ? null : (
          // `role="alert"` so a refused move is not merely polite: the row stayed
          // put and the user needs to know why without hunting for it. It is
          // dismissible because a refusal is a transient explanation, not a state
          // of the board.
          <div class="bl-alert bl-alert-warning backlog-refusal" role="alert">
            <Icon name="alert" size={16} />
            <span class="bl-alert-text">{backlog.moveAttempt.message}</span>
            <Button variant="ghost" size="sm" onClick={backlog.clearRefusal}>Dismiss</Button>
          </div>
        )}
        {backlog.error === "" ? null : (
          <div class="bl-alert bl-alert-danger" role="alert">
            <Icon name="alert" size={16} />
            <span class="bl-alert-text">{backlog.error}</span>
            <Button variant="outline" size="sm" onClick={backlog.refresh}>Retry</Button>
          </div>
        )}

        <div class="bl-panel">
          <QuickAdd backlog={backlog} />
          {backlog.addError === "" ? null : <p class="bl-quick-error" role="alert">{backlog.addError}</p>}

          {empty ? (
            <EmptyState
              icon="backlog"
              title="Your backlog is empty"
              description="Capture upcoming work above, or create a fully described item. Drag rows to set priority order and nest them to break work down."
              action={<Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>}
            />
          ) : (
            <BacklogTable
              backlog={backlog}
              targets={targets}
              levels={levels}
              dragging={dragging}
              doneCounts={doneCounts}
              onMove={move}
              onDragStateChange={setDragging}
              onUpdate={update}
              onDelete={remove}
            />
          )}
        </div>
        {empty || backlog.loading ? null : (
          <p class="bl-footnote">
            <Icon name="keyboard" size={13} />
            Drag a row to reorder or nest it, or focus a row and press <kbd class="ui-kbd">Alt</kbd> with an arrow key.
          </p>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
