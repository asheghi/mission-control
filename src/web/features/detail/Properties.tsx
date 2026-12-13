import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import {
  AssigneeLabel,
  AssigneePicker,
  DueBadge,
  DueDatePicker,
  EstimatePicker,
  Icon,
  LabelBadge,
  LabelPicker,
  PRIORITY_LABELS,
  PriorityIcon,
  PriorityPicker,
  PropertyTrigger,
  STATUS_LABELS,
  StatusIcon,
  StatusPicker,
  TypeIcon,
  TypePicker,
  cn,
} from "../../ui";
import type { LabelSummary } from "../../lib/types";
import { taskTypeAllowed } from "./helpers";
import { ROSTER_UNAVAILABLE_NOTE, TimeAgo, typeLabel } from "./components";
import type { DetailState } from "./types";

function Row({ label, children, id }: { label: string; children: ComponentChildren; id?: string }) {
  return (
    <div class="dv-prop" id={id}>
      <dt class="dv-prop-label">{label}</dt>
      <dd class="dv-prop-value">{children}</dd>
    </div>
  );
}

/**
 * The Properties card: every field of the item as a label → picker row, then
 * quiet metadata. Changes go through the view's per-field save queue, so they
 * show at once and a rejected write rolls back with an error toast.
 *
 * On a narrow screen the card collapses to a one-line summary near the top of
 * the page; the toggle is only shown there.
 */
export function Properties({ detail, onChangeParent }: { detail: DetailState; onChangeParent: (trigger: HTMLElement | null) => void }) {
  const [expanded, setExpanded] = useState(false);
  const parentButton = useRef<HTMLButtonElement>(null);
  const item = detail.item;
  if (item === null) return null;
  const busy = detail.deleting;
  const assigneeKnown = item.assignee === null || detail.participants.some((person) => person.id === item.assignee?.id);
  const taskAllowed = taskTypeAllowed(item.parentId);
  const creator = detail.history.find((entry) => entry.field === "created")?.actorName;
  const labelFor = (name: string, index: number): LabelSummary =>
    detail.labels.find((label) => label.name === name)
      ?? item.labels.find((label) => label.name === name)
      ?? { id: -1 - index, name, color: "var(--muted-foreground)" };

  return (
    <section class={cn("dv-card dv-props", expanded && "is-expanded")} aria-labelledby="dv-props-heading" aria-busy={detail.fieldsBusy}>
      <div class="dv-card-head">
        <h2 id="dv-props-heading" class="dv-card-title">Properties</h2>
        <button type="button" class="dv-props-toggle dv-icon-btn" aria-expanded={expanded} aria-controls="dv-props-body"
          aria-label={expanded ? "Hide properties" : "Show all properties"} onClick={() => setExpanded((value) => !value)}>
          <Icon name={expanded ? "chevronDown" : "chevronRight"} size={15} />
        </button>
      </div>
      {/* The collapsed summary: what matters at a glance on a phone. */}
      <div class="dv-props-summary" aria-hidden="true" onClick={() => setExpanded(true)}>
        <span><StatusIcon status={item.status} />{STATUS_LABELS[item.status]}</span>
        <span><PriorityIcon priority={item.priority} />{PRIORITY_LABELS[item.priority]}</span>
        <span><AssigneeLabel assignee={item.assignee} /></span>
        {item.dueDate === null ? null : <DueBadge date={item.dueDate} done={item.status === "done"} />}
      </div>
      <dl id="dv-props-body" class="dv-props-body">
        <Row label="Status">
          <StatusPicker value={item.status} onChange={(status) => detail.patchField({ status })} disabled={busy} />
        </Row>
        <Row label="Priority">
          <PriorityPicker value={item.priority} onChange={(priority) => detail.patchField({ priority })} disabled={busy} />
        </Row>
        <Row label="Type">
          <TypePicker value={item.type} allowTask={taskAllowed} onChange={(type) => {
            // Guard the server's own invariant: a Task with no parent is a 400.
            if (type !== "task" || taskAllowed) detail.patchField({ type });
          }} trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Type: ${typeLabel(item.type)}${taskAllowed ? "" : ". Task requires a parent."}`}>
              <TypeIcon type={item.type} />
              <span>{typeLabel(item.type)}</span>
            </PropertyTrigger>
          )} />
        </Row>
        <Row label="Assignee">
          {assigneeKnown ? (
            <AssigneePicker value={item.assignee?.id ?? null} onChange={(assigneeId) => detail.patchField({ assigneeId })} disabled={busy}
              trigger={(props) => (
                // The trigger shows the item's own assignee, never a roster
                // lookup: a missing roster entry must not read as "Unassigned".
                <PropertyTrigger triggerProps={props} label={`Assignee: ${item.assignee?.name ?? "Unassigned"}`}>
                  <AssigneeLabel assignee={item.assignee} />
                </PropertyTrigger>
              )} />
          ) : (
            <span class="dv-prop-static" title={`${ROSTER_UNAVAILABLE_NOTE} Reopen the page to change it.`}>
              <AssigneeLabel assignee={item.assignee} />
            </span>
          )}
        </Row>
        <Row label="Labels">
          <div class="dv-labels" aria-busy={detail.labelsBusy}>
            {detail.selectedLabelNames.map((name, index) => (
              <LabelBadge key={name} label={labelFor(name, index)} onRemove={() => detail.removeLabel(name)} />
            ))}
            <LabelPicker value={detail.selectedLabelNames} onChange={(names) => detail.setLabelNames(names)} trigger={(props) => (
              <PropertyTrigger triggerProps={props} label="Edit labels" class={cn("dv-label-add", detail.selectedLabelNames.length > 0 && "is-icon")}>
                <Icon name={detail.selectedLabelNames.length === 0 ? "tag" : "plus"} size={14} />
                {detail.selectedLabelNames.length === 0 ? <span class="muted">Add label</span> : null}
              </PropertyTrigger>
            )} />
          </div>
        </Row>
        <Row label="Due date">
          <DueDatePicker value={item.dueDate} onChange={(dueDate) => detail.patchField({ dueDate })} disabled={busy}
            trigger={(props) => (
              <PropertyTrigger triggerProps={props} label={item.dueDate === null ? "Set due date" : `Due ${item.dueDate}`}>
                {item.dueDate === null
                  ? <><Icon name="calendar" size={14} class="muted" /><span class="muted">No due date</span></>
                  : <DueBadge date={item.dueDate} done={item.status === "done"} />}
              </PropertyTrigger>
            )} />
        </Row>
        <Row label="Estimate">
          <EstimatePicker value={item.estimate} onChange={(estimate) => detail.patchField({ estimate })} disabled={busy} />
        </Row>
        <Row label="Parent">
          <div class="dv-parent">
            {detail.parent === null ? (
              <button ref={parentButton} type="button" class="property-trigger property-trigger-ghost" disabled={busy || detail.relationshipsBusy}
                onClick={() => onChangeParent(parentButton.current)}>
                <Icon name="cornerDownRight" size={14} class="muted" /><span class="muted">Set parent</span>
              </button>
            ) : (
              <>
                <a class="dv-parent-link" href={`#/item/${detail.parent.id}`} title={detail.parent.title}>
                  <TypeIcon type={detail.parent.type} size={14} />
                  <span class="dv-id">#{detail.parent.id}</span>
                  <span class="dv-parent-title">{detail.parent.title}</span>
                </a>
                <span class="dv-parent-actions">
                  <button ref={parentButton} type="button" class="dv-icon-btn" aria-label="Change parent" title="Change parent"
                    disabled={busy || detail.relationshipsBusy} onClick={() => onChangeParent(parentButton.current)}>
                    <Icon name="pencil" size={13} />
                  </button>
                  {item.type === "task" ? null : (
                    <button type="button" class="dv-icon-btn" aria-label="Remove parent" title="Remove parent"
                      disabled={busy || detail.relationshipsBusy} onClick={() => void detail.setParent(null)}>
                      <Icon name="x" size={14} />
                    </button>
                  )}
                </span>
              </>
            )}
          </div>
        </Row>
        <div class="dv-prop dv-prop-meta dv-meta-first">
          <dt class="dv-prop-label">Created</dt>
          <dd class="dv-prop-value"><TimeAgo iso={item.createdAt} />{creator === undefined ? null : <> by {creator}</>}</dd>
        </div>
        <div class="dv-prop dv-prop-meta">
          <dt class="dv-prop-label">Updated</dt>
          <dd class="dv-prop-value"><TimeAgo iso={item.updatedAt} /></dd>
        </div>
        {item.closedAt === null ? null : (
          <div class="dv-prop dv-prop-meta">
            <dt class="dv-prop-label">Closed</dt>
            <dd class="dv-prop-value"><TimeAgo iso={item.closedAt} /></dd>
          </div>
        )}
      </dl>
    </section>
  );
}
