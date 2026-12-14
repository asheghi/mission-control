import type { Ref } from "preact";
import { useDirectory } from "../lib/directory/useDirectory";
import { Input } from "../ui/primitives/Input";
import { Textarea } from "../ui/primitives/Textarea";
import { AssigneePicker } from "../ui/work/AssigneePicker";
import { DueDatePicker } from "../ui/work/DueDatePicker";
import { EstimatePicker } from "../ui/work/EstimatePicker";
import { LabelBadge } from "../ui/work/LabelBadge";
import { LabelPicker } from "../ui/work/LabelPicker";
import { PriorityPicker } from "../ui/work/PriorityPicker";
import { StatusPicker } from "../ui/work/StatusPicker";
import { TypePicker } from "../ui/work/TypePicker";
import type { Draft } from "./createItemDraft";

interface CreateItemFormProps {
  draft: Draft;
  error: string;
  titleRef: Ref<HTMLInputElement>;
  patch: (next: Partial<Draft>) => void;
  onSubmit: (event: Event) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export function CreateItemForm({ draft, error, titleRef, patch, onSubmit, onKeyDown }: CreateItemFormProps) {
  const directory = useDirectory();
  const labelObjects = draft.labels.map((name) =>
    directory.labels.find((label) => label.name.toLowerCase() === name.toLowerCase()) ?? { id: -1, name, color: "#94a3b8" });
  return (
    <form class="create-item-form" onSubmit={onSubmit} onKeyDown={onKeyDown}>
      <Input
        elementRef={titleRef}
        id="create-item-title"
        class="create-item-title"
        placeholder="Item title"
        aria-label="Title"
        maxLength={256}
        value={draft.title}
        aria-invalid={error !== "" && draft.title.trim() === ""}
        onInput={(event) => patch({ title: event.currentTarget.value })}
      />
      <Textarea
        id="create-item-body"
        class="create-item-body"
        placeholder="Add a description… (Markdown, @mentions)"
        aria-label="Description"
        rows={5}
        value={draft.body}
        onInput={(event) => patch({ body: event.currentTarget.value })}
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
  );
}
