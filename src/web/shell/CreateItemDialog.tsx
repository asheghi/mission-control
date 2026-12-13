// The one "new work item" form, opened from anywhere (sidebar, `c`, a column,
// a parent's "Add sub-item"). Every property is set up front with the same
// pickers the detail view uses, so creating and editing feel identical.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";
import * as api from "../api.js";
import { createItemRequests, itemCreated, type CreateItemDefaults } from "../lib/bus";
import {
  AssigneePicker,
  Button,
  Checkbox,
  Dialog,
  DueDatePicker,
  EstimatePicker,
  Input,
  Kbd,
  LabelBadge,
  LabelPicker,
  PriorityPicker,
  StatusPicker,
  Textarea,
  toast,
  TypePicker,
} from "../ui";
import { useDirectory } from "../lib/directory";
import { safeErrorMessage } from "./safe-error";

interface Draft {
  title: string;
  body: string;
  type: WorkItemType;
  status: WorkStatus;
  priority: Priority;
  assigneeId: number | null;
  labels: string[];
  dueDate: string | null;
  estimate: number | null;
  parentId: number | null;
}

function draftFrom(defaults: CreateItemDefaults): Draft {
  const parentId = defaults.parentId ?? null;
  return {
    title: "",
    body: "",
    type: defaults.type ?? (parentId === null ? "user_story" : "task"),
    status: defaults.status ?? "todo",
    priority: defaults.priority ?? 2,
    assigneeId: defaults.assigneeId ?? null,
    labels: [],
    dueDate: null,
    estimate: null,
    parentId,
  };
}

export function CreateItemDialog() {
  const [open, setOpen] = useState(false);
  const [defaults, setDefaults] = useState<CreateItemDefaults>({});
  const [draft, setDraft] = useState<Draft>(() => draftFrom({}));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createMore, setCreateMore] = useState(false);
  const [parentTitle, setParentTitle] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const directory = useDirectory();

  useEffect(() => createItemRequests.listen((next) => {
    setDefaults(next);
    setDraft(draftFrom(next));
    setError("");
    setParentTitle(null);
    setOpen(true);
    if (next.parentId !== undefined) {
      api.getItem(next.parentId).then(
        (response: { data: { item: { title: string } } }) => setParentTitle(response.data.item.title),
        () => setParentTitle(null),
      );
    }
  }), []);

  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }));

  const submit = async (event?: Event): Promise<void> => {
    event?.preventDefault();
    const title = draft.title.trim();
    if (title === "") {
      setError("Give the item a title.");
      titleRef.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await api.createItem({
        title,
        type: draft.type,
        priority: draft.priority,
        ...(draft.body.trim() !== "" ? { body: draft.body } : {}),
        ...(draft.assigneeId !== null ? { assigneeId: draft.assigneeId } : {}),
        ...(draft.parentId !== null ? { parentId: draft.parentId } : {}),
        ...(draft.labels.length > 0 ? { labels: draft.labels } : {}),
        ...(draft.dueDate !== null ? { dueDate: draft.dueDate } : {}),
        ...(draft.estimate !== null ? { estimate: draft.estimate } : {}),
      });
      const id = (response.data as { item: { id: number } }).item.id;
      // New items always start in To do; a non-default status is a follow-up patch.
      if (draft.status !== "todo") await api.updateItem(id, { status: draft.status });
      itemCreated.emit(id);
      toast({ title: `Created #${id}`, description: title, variant: "success", action: { label: "Open", onClick: () => { location.hash = `#/item/${id}`; } } });
      if (createMore) {
        setDraft({ ...draftFrom(defaults), type: draft.type, assigneeId: draft.assigneeId, labels: draft.labels });
        titleRef.current?.focus();
      } else {
        setOpen(false);
      }
    } catch (caught) {
      setError(safeErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void submit(event);
  };

  const labelObjects = draft.labels.map((name) =>
    directory.labels.find((label) => label.name.toLowerCase() === name.toLowerCase()) ?? { id: -1, name, color: "#94a3b8" });

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      size="lg"
      class="create-item-dialog"
      initialFocus="#create-item-title"
      title={draft.parentId !== null ? `New sub-item${parentTitle !== null ? ` in “${parentTitle}”` : ` of #${draft.parentId}`}` : "New work item"}
      footer={
        <div class="create-item-footer">
          <label class="create-more">
            <Checkbox checked={createMore} onChange={(event) => setCreateMore((event.currentTarget as HTMLInputElement).checked)} />
            Create more
          </label>
          <span class="create-item-hint"><Kbd>Ctrl</Kbd><Kbd>Enter</Kbd></span>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={busy} onClick={() => void submit()}>Create item</Button>
        </div>
      }
    >
      <form class="create-item-form" onSubmit={(event) => void submit(event)} onKeyDown={onKeyDown}>
        <Input
          elementRef={titleRef}
          id="create-item-title"
          class="create-item-title"
          placeholder="Item title"
          aria-label="Title"
          maxLength={256}
          value={draft.title}
          aria-invalid={error !== "" && draft.title.trim() === ""}
          onInput={(event) => patch({ title: (event.currentTarget as HTMLInputElement).value })}
        />
        <Textarea
          id="create-item-body"
          class="create-item-body"
          placeholder="Add a description… (Markdown, @mentions)"
          aria-label="Description"
          rows={5}
          value={draft.body}
          onInput={(event) => patch({ body: (event.currentTarget as HTMLTextAreaElement).value })}
        />
        <div class="create-item-properties" role="group" aria-label="Properties">
          <TypePicker value={draft.type} allowTask={draft.parentId !== null} onChange={(type) => patch({ type })} />
          <StatusPicker value={draft.status} onChange={(status) => patch({ status })} />
          <PriorityPicker value={draft.priority} onChange={(priority) => patch({ priority })} />
          <AssigneePicker value={draft.assigneeId} onChange={(assigneeId) => patch({ assigneeId })} />
          <LabelPicker value={draft.labels} onChange={(labels) => patch({ labels: [...labels] })} />
          <DueDatePicker value={draft.dueDate} onChange={(dueDate) => patch({ dueDate })} />
          <EstimatePicker value={draft.estimate} onChange={(estimate) => patch({ estimate })} />
        </div>
        {labelObjects.length > 0 ? (
          <div class="create-item-labels">
            {labelObjects.map((label) => (
              <LabelBadge key={label.name} label={label} onRemove={() => patch({ labels: draft.labels.filter((name) => name !== label.name) })} />
            ))}
          </div>
        ) : null}
        {error !== "" ? <p class="form-error" role="alert">{error}</p> : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
