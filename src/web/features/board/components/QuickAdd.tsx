import type { TargetedSubmitEvent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { BOARD_COLUMN_LABELS } from "../boardColumnLabels";

interface QuickAddProps {
  status: WorkStatus;
  busy: boolean;
  onAdd: (status: WorkStatus, title: string) => Promise<boolean>;
}

/** A quiet "Add item" row at the foot of a column that opens into a title field. */
export function QuickAdd({ status, busy, onAdd }: QuickAddProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!busy && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [busy]);

  const submit = async (event: TargetedSubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy || title.trim() === "") return;
    restoreFocusRef.current = true;
    if (await onAdd(status, title)) setTitle("");
  };

  const label = `Add item to ${BOARD_COLUMN_LABELS[status]}`;
  if (!open) {
    return (
      <button type="button" class="bd-add-row" onClick={() => setOpen(true)}>
        <Icon name="plus" size={14} />
        <span>Add item</span>
      </button>
    );
  }
  return (
    <form class="bd-quick-add" aria-busy={busy} onSubmit={(event) => { void submit(event); }}>
      <input
        ref={inputRef}
        type="text"
        name={`quick-add-${status}`}
        title={label}
        value={title}
        readOnly={busy}
        autoComplete="off"
        maxLength={256}
        placeholder={busy ? "Adding…" : "Title, then Enter"}
        aria-label={label}
        onInput={(event) => setTitle(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setTitle("");
            setOpen(false);
          }
        }}
        onBlur={() => { if (title.trim() === "" && !busy) setOpen(false); }}
      />
      <Button type="submit" size="sm" loading={busy} disabled={busy || title.trim() === ""}>Add</Button>
    </form>
  );
}
