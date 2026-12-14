// The one "new work item" form, opened from anywhere (sidebar, `c`, a column,
// a parent's "Add sub-item"). Every property is set up front with the same
// pickers the detail view uses, so creating and editing feel identical.
import { createItem } from "../api/createItem";
import { getItem } from "../api/getItem";
import { updateItem } from "../api/updateItem";
import { useEffect, useRef, useState } from "preact/hooks";
import { createItemRequests } from "../lib/bus/createItemRequests";
import { itemCreated } from "../lib/bus/itemCreated";
import { type CreateItemDefaults } from "../lib/bus/createItemDefaults";
import { Button } from "../ui/primitives/Button";
import { Checkbox } from "../ui/primitives/Checkbox";
import { Dialog } from "../ui/overlays/Dialog";
import { Kbd } from "../ui/primitives/Kbd";
import { toast } from "../ui/toast/toast";
import { CreateItemForm } from "./CreateItemForm";
import { draftFrom } from "./draftFrom";
import type { Draft } from "./createItemDraft";
import { safeErrorMessage } from "./safe-error";

export function CreateItemDialog() {
  const [open, setOpen] = useState(false);
  const [defaults, setDefaults] = useState<CreateItemDefaults>({});
  const [draft, setDraft] = useState<Draft>(() => draftFrom({}));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createMore, setCreateMore] = useState(false);
  const [parentTitle, setParentTitle] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => createItemRequests.listen((next) => {
    setDefaults(next);
    setDraft(draftFrom(next));
    setError("");
    setParentTitle(null);
    setOpen(true);
    if (next.parentId !== undefined) {
      getItem(next.parentId).then(
        (response) => { setParentTitle((response.data as { item: { title: string } }).item.title); },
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
      const response = await createItem({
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
      if (draft.status !== "todo") await updateItem(id, { status: draft.status });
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
            <Checkbox checked={createMore} onChange={(event) => setCreateMore(event.currentTarget.checked)} />
            Create more
          </label>
          <span class="create-item-hint"><Kbd>Ctrl</Kbd><Kbd>Enter</Kbd></span>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={busy} onClick={() => void submit()}>Create item</Button>
        </div>
      }
    >
      <CreateItemForm draft={draft} error={error} titleRef={titleRef} patch={patch} onSubmit={(event) => void submit(event)} onKeyDown={onKeyDown} />
    </Dialog>
  );
}
