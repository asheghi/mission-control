import { useEffect, useState } from "preact/hooks";
import type { WorkStatus } from "../../../domain/types";
import { Avatar } from "../../ui/primitives/Avatar";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/icons/Icon";
import { PropertyTrigger } from "../../ui/work/PropertyTrigger";
import { STATUS_LABELS } from "../../ui/work/statusLabels";
import { StatusIcon } from "../../ui/work/StatusIcon";
import { StatusPicker } from "../../ui/work/StatusPicker";
import { TypeIcon } from "../../ui/work/TypeIcon";
import { cn } from "../../ui/primitives/cn";
import { toast } from "../../ui/toast/toast";
import { openCreateItem } from "../../lib/bus/openCreateItem";
import { useDirectory } from "../../lib/directory/useDirectory";
import { updateItem } from "../../api/updateItem";
import { childProgress } from "./activity/childProgress";
import type { DetailItem, DetailState } from "./types";

/**
 * The item's direct children, with a status picker on each row and a progress
 * summary. A status change is shown at once and confirmed by the refresh that
 * follows; a rejected write puts the row back and says so.
 */
/** Up to this many done children are listed inline; more fold behind a toggle. */
const DONE_FOLD_THRESHOLD = 5;

export function SubItems({ detail }: { detail: DetailState }) {
  const directory = useDirectory();
  const [pending, setPending] = useState<ReadonlyMap<number, WorkStatus>>(new Map());
  const [showDone, setShowDone] = useState(false);
  // A fresh payload is authoritative: drop optimistic values it now covers.
  useEffect(() => {
    setPending((current) => {
      if (current.size === 0) return current;
      const next = new Map(current);
      for (const child of detail.children) if (next.get(child.id) === child.status) next.delete(child.id);
      return next.size === current.size ? current : next;
    });
  }, [detail.children]);
  const item = detail.item;
  if (item === null) return null;
  const children: readonly DetailItem[] = detail.children.map((child) => {
    const status = pending.get(child.id);
    return status === undefined ? child : { ...child, status };
  });
  const progress = childProgress(children);
  // Open children first; a long tail of finished ones folds away so the
  // activity feed below stays reachable.
  const open = children.filter((child) => child.status !== "done");
  const done = children.filter((child) => child.status === "done");
  const foldDone = done.length > DONE_FOLD_THRESHOLD && !showDone;
  const rows = foldDone ? open : [...open, ...done];

  const setStatus = (child: DetailItem, status: WorkStatus): void => {
    setPending((current) => new Map(current).set(child.id, status));
    void updateItem(child.id, { status }).then(
      () => detail.reload(),
      (error: unknown) => {
        setPending((current) => {
          const next = new Map(current);
          next.delete(child.id);
          return next;
        });
        toast.error(`Could not update #${child.id}`, error instanceof Error ? error.message : undefined);
      },
    );
  };

  return (
    <section class="dv-subitems" aria-labelledby="dv-subitems-heading">
      <div class="dv-section-head">
        <h2 id="dv-subitems-heading" class="dv-section-title">Sub-items</h2>
        {progress.total === 0 ? null : (
          <span class="dv-progress" title={`${progress.percent}% complete`}>
            <span class="dv-progress-bar" role="progressbar" aria-label="Sub-items done" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
              <span style={`width:${progress.percent}%`} />
            </span>
            <span class="dv-progress-text">{progress.done} of {progress.total} done</span>
          </span>
        )}
        <Button variant="ghost" size="sm" icon="plus" class="dv-head-action" disabled={detail.deleting}
          onClick={() => openCreateItem({ parentId: item.id })}>Add sub-item</Button>
      </div>
      {children.length === 0 ? (
        <p class="dv-empty-line">No sub-items. Break the work down with <strong>Add sub-item</strong>.</p>
      ) : (
        <ul class="relationship-list dv-subitem-list">
          {rows.map((child) => {
            const color = child.assignee === null ? undefined
              : directory.participants.find((person) => person.id === child.assignee?.id)?.avatarColor;
            return (
              <li key={child.id} class={cn("dv-subitem", child.status === "done" && "is-done")}>
                <StatusPicker value={child.status} onChange={(status) => setStatus(child, status)} trigger={(props) => (
                  <PropertyTrigger triggerProps={props} class="dv-subitem-status" label={`Status of #${child.id}: ${STATUS_LABELS[child.status]}. Change status`}>
                    <StatusIcon status={child.status} />
                  </PropertyTrigger>
                )} />
                <TypeIcon type={child.type} size={14} />
                <span class="dv-id">#{child.id}</span>
                <a class="dv-subitem-title" href={`#/item/${child.id}`}>{child.title}</a>
                {child.assignee === null ? <span class="ui-avatar ui-avatar-sm ui-avatar-empty dv-subitem-avatar" title="Unassigned" /> : (
                  <span class="dv-subitem-avatar" title={`Assigned to ${child.assignee.name}`}>
                    <Avatar name={child.assignee.name} kind={child.assignee.kind} size="sm" {...(color !== undefined ? { color } : {})} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {done.length > DONE_FOLD_THRESHOLD ? (
        <button type="button" class="dv-show-older dv-subitems-toggle" aria-expanded={!foldDone} onClick={() => setShowDone(foldDone)}>
          <Icon name={foldDone ? "chevronDown" : "chevronUp"} size={14} />
          {foldDone ? `Show ${done.length} done` : `Hide ${done.length} done`}
        </button>
      ) : null}
    </section>
  );
}
