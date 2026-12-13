import { useEffect, useRef, useState } from "preact/hooks";
import { ITEM_RELATIONSHIP_LABELS } from "../../../domain/types";
import { Button, Dialog, Icon, Input, NativeSelect } from "../../ui";
import { parseItemId } from "./helpers";
import { RelationshipRow } from "./components";
import { DETAIL_ADD_RELATIONSHIP_NAMES, DETAIL_RELATIONSHIP_GROUPS } from "./types";
import type { DetailState } from "./types";

/** What the add-link dialog can create: a relationship, a parent, or a new child. */
export type LinkDialogName = (typeof DETAIL_ADD_RELATIONSHIP_NAMES)[number] | "parent" | "new_child";

export interface LinkDialogRequest {
  readonly name: LinkDialogName;
  /** Focus returns here when the dialog closes. */
  readonly returnFocus: HTMLElement | null;
}

/**
 * The add-link dialog, on the shared Dialog look.
 *
 * The draft (type, item id, child title) survives a failed submit and a close,
 * and is cleared only after a link is actually added. While a request is in
 * flight the dialog cannot be dismissed — not by Escape, the backdrop, or the
 * close button — because closing it would hide the outcome of a write the user
 * is still waiting for.
 */
export function LinkDialog({ detail, request, onClose }: {
  detail: DetailState;
  request: LinkDialogRequest | null;
  onClose: () => void;
}) {
  const [name, setName] = useState<string>("related");
  const [target, setTarget] = useState("");
  const [childTitle, setChildTitle] = useState("");
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(true);
  const open = request !== null;
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (request === null) return;
    returnFocus.current = request.returnFocus;
    setName(request.name);
    setError(false);
  }, [request]);

  useEffect(() => {
    // Escape is swallowed before the dialog sees it while a request is in
    // flight; the dialog's own `cancel` is a second line of defence.
    const preventEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && submitting.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("keydown", preventEscape, true);
    return () => {
      mounted.current = false;
      document.removeEventListener("keydown", preventEscape, true);
    };
  }, []);

  const busy = saving || detail.relationshipsBusy || detail.deleting;
  const itemId = parseItemId(target);
  const close = (): void => {
    if (submitting.current) return;
    onClose();
    // Read the request itself first: `returnFocus` is filled by an effect, and
    // Preact runs effects after paint, so an Escape pressed straight after the
    // dialog opens would otherwise find it still empty and drop focus to <body>.
    const focusTarget = request?.returnFocus ?? returnFocus.current;
    requestAnimationFrame(() => focusTarget?.focus());
  };

  const settle = (saved: boolean): void => {
    if (!mounted.current) return;
    submitting.current = false;
    setSaving(false);
    if (saved) { close(); setTarget(""); setChildTitle(""); }
    else setError(true);
  };

  const invalid = name === "new_child" ? childTitle.trim() === "" : itemId === null;
  const submit = (event: Event): void => {
    event.preventDefault();
    if (busy || submitting.current || invalid) return;
    submitting.current = true;
    setSaving(true);
    setError(false);
    if (name === "new_child") {
      void detail.createSubtask(childTitle).then(settle);
    } else if (itemId !== null) {
      if (name === "parent") void detail.setParent(itemId).then(settle);
      else {
        const relationship = DETAIL_ADD_RELATIONSHIP_NAMES.find((candidate) => candidate === name);
        if (relationship !== undefined) void detail.addRelationship(relationship, itemId).then(settle);
        else settle(false);
      }
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => { if (!next) close(); }}
      title={<span id="link-dialog-heading">{name === "parent" ? "Set parent" : name === "new_child" ? "Add sub-task" : "Add link"}</span>}
      description={name === "parent" ? "Move this item under another item, by its ID." : name === "new_child" ? "Create a task under this item." : "Connect this item to another one by its ID."}
      size="sm"
      class="link-dialog"
      hideClose
      initialFocus="#detail-relationship-name"
    >
      <button type="button" class="ui-btn ui-btn-ghost ui-btn-size-icon-sm ui-dialog-close" aria-label="Close add link" disabled={busy} onClick={close}>
        <Icon name="x" size={16} />
      </button>
      <form class="link-dialog-form dv-link-form" onSubmit={submit}>
        <div class="ui-field">
          <label class="ui-label" for="detail-relationship-name">Link type</label>
          <NativeSelect id="detail-relationship-name" name="relationship" value={name} disabled={busy} onChange={(event) => setName(event.currentTarget.value)}>
            {DETAIL_ADD_RELATIONSHIP_NAMES.map((value) => <option value={value} key={value}>{ITEM_RELATIONSHIP_LABELS[value]}</option>)}
            <option value="parent">Parent</option>
            <option value="new_child">New sub-task</option>
          </NativeSelect>
        </div>
        {name === "new_child" ? (
          <div class="ui-field">
            <label class="ui-label" for="detail-subtask-title">Sub-task title</label>
            <Input id="detail-subtask-title" name="child-title" autoComplete="off" value={childTitle} maxLength={256} disabled={busy}
              placeholder="What needs doing?" onInput={(event) => setChildTitle(event.currentTarget.value)} />
          </div>
        ) : (
          <div class="ui-field">
            <label class="ui-label" for="detail-relationship-item-id">Item ID</label>
            <Input id="detail-relationship-item-id" name="item-id" inputMode="numeric" autoComplete="off" value={target} placeholder="e.g. 42"
              disabled={busy} aria-invalid={target !== "" && itemId === null} onInput={(event) => setTarget(event.currentTarget.value)} />
          </div>
        )}
        {!error ? null : <p class="error-banner dv-form-error" role="alert"><Icon name="alert" size={14} />Could not add link. Check the item ID and link type, then retry.</p>}
        <div class="link-dialog-actions ui-dialog-footer dv-link-actions">
          <Button variant="outline" disabled={busy} onClick={close}>Cancel</Button>
          <Button type="submit" loading={busy} disabled={invalid}>{busy ? "Adding…" : "Add"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Populated relationship groups. Parent and sub-items have their own homes. */
export function Links({ detail, onAdd }: { detail: DetailState; onAdd: (trigger: HTMLElement | null) => void }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const busy = detail.relationshipsBusy || detail.deleting;
  const hasLinks = detail.duplicateOf !== null || DETAIL_RELATIONSHIP_GROUPS.some((group) => detail[group.key].length > 0);
  return (
    <section class="detail-relationships dv-card dv-links" aria-labelledby="detail-relationships-heading" aria-busy={busy}>
      <div class="dv-card-head">
        <h2 id="detail-relationships-heading" class="dv-card-title">Links</h2>
        <button ref={trigger} class="detail-add-link dv-icon-btn" type="button" aria-label="Add link" title="Add link" disabled={busy}
          onClick={() => onAdd(trigger.current)}>
          <Icon name="plus" size={15} />
        </button>
      </div>
      {!hasLinks ? <p class="dv-empty-line">No links.</p> : null}
      {DETAIL_RELATIONSHIP_GROUPS.map((group) => detail[group.key].length === 0 ? null : (
        <div class={`relationship-group relationship-${group.key}`} key={group.key}>
          <h3 class="dv-group-title">{ITEM_RELATIONSHIP_LABELS[group.name]}</h3>
          <ul class="relationship-list dv-link-list">
            {detail[group.key].map((link) => (
              <RelationshipRow key={link.id} item={link.item} relationshipName={group.name}
                relationshipId={group.removable ? link.id : undefined}
                onRemove={group.removable ? detail.removeRelationship : undefined} busy={busy} />
            ))}
          </ul>
        </div>
      ))}
      {detail.duplicateOf === null ? null : (
        <div class="relationship-group relationship-duplicate-of">
          <h3 class="dv-group-title">Duplicate of</h3>
          <ul class="relationship-list dv-link-list">
            <RelationshipRow item={detail.duplicateOf.item} relationshipName="duplicate_of" relationshipId={detail.duplicateOf.id} onRemove={detail.removeRelationship} busy={busy} />
          </ul>
        </div>
      )}
    </section>
  );
}
