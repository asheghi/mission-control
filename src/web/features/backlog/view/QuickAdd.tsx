import { useState } from "preact/hooks";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { PropertyTrigger } from "../../../ui/work/PropertyTrigger";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { TypePicker } from "../../../ui/work/TypePicker";
import type { BacklogState } from "../types";

/** The one-line form that adds a top-level item to the end of the backlog. */
export function QuickAdd({ backlog }: { readonly backlog: BacklogState }) {
  const [draft, setDraft] = useState("");
  return (
    <form
      class="backlog-add bl-quick-add"
      aria-busy={backlog.adding}
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.trim() === "") return;
        backlog.addItem(draft);
        setDraft("");
      }}
    >
      {/* A Task needs a parent, so it is not offered here: the picker only
          lists the types that are valid at the top level. */}
      <TypePicker
        value={backlog.quickAddType}
        allowTask={false}
        onChange={backlog.setQuickAddType}
        trigger={(triggerProps) => (
          <PropertyTrigger
            triggerProps={triggerProps}
            label={`Type for the new item: ${WORK_ITEM_TYPE_LABELS[backlog.quickAddType]}`}
            class="bl-quick-type"
          >
            <TypeIcon type={backlog.quickAddType} />
            <span class="bl-quick-type-label">{WORK_ITEM_TYPE_LABELS[backlog.quickAddType]}</span>
            <Icon name="chevronDown" size={12} class="bl-quick-chevron" />
          </PropertyTrigger>
        )}
      />
      <label for="backlog-add-title" class="sr-only">Add backlog item</label>
      <input
        id="backlog-add-title"
        class="bl-quick-input"
        name="title"
        autoComplete="off"
        value={draft}
        maxLength={256}
        placeholder="Add to the backlog…"
        aria-describedby="backlog-add-hint"
        disabled={backlog.adding}
        onInput={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && draft !== "") {
            event.preventDefault();
            setDraft("");
          }
        }}
      />
      <span id="backlog-add-hint" class="sr-only">Press Enter to add. Tasks are created inside an existing item, so they are not offered at the top level.</span>
      <Button
        type="submit"
        size="sm"
        variant={draft.trim() === "" ? "ghost" : "default"}
        class="bl-quick-submit"
        loading={backlog.adding}
        disabled={backlog.adding || draft.trim() === ""}
      >
        {backlog.adding ? "Adding…" : "Add"}
      </Button>
    </form>
  );
}
