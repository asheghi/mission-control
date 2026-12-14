import { useEffect, useRef } from "preact/hooks";
import { cn } from "../../../ui/primitives/cn";
import type { DetailState } from "../types";

/**
 * The large, inline-editable title. It reads as plain text until hovered or
 * focused; Enter saves (a title is one line), and a pasted line break becomes a
 * space rather than an invisible newline in the stored title.
 */
export function TitleEditor({ detail }: { detail: DetailState }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // `field-sizing: content` grows the field natively; this keeps browsers that
  // lack it from clipping a long title to one line.
  useEffect(() => {
    const element = ref.current;
    if (element === null || CSS.supports("field-sizing", "content")) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [detail.titleDraft]);
  const invalid = detail.titleDraft.trim() === "";
  return (
    <div class="dv-title-field">
      <label for="detail-title" class="sr-only">Title</label>
      <textarea
        ref={ref}
        id="detail-title"
        class="dv-title"
        name="title"
        rows={1}
        value={detail.titleDraft}
        maxLength={256}
        autoComplete="off"
        spellcheck
        aria-invalid={invalid}
        aria-describedby="detail-title-state"
        disabled={detail.deleting}
        onFocus={() => detail.setTitleFocused(true)}
        onInput={(event) => {
          const raw = event.currentTarget.value;
          const value = raw.replace(/\r?\n/g, " ");
          if (value !== raw) event.currentTarget.value = value;
          detail.setTitleDraft(value);
        }}
        onBlur={() => { detail.setTitleFocused(false); void detail.flushTitle(); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.currentTarget.blur(); return; }
          if (event.key !== "Enter") return;
          event.preventDefault();
          void detail.flushTitle();
        }}
      />
      <span id="detail-title-state" class={cn("dv-save-state", invalid && "is-invalid")} aria-hidden={detail.titleStatus === "" ? "true" : undefined}>
        {detail.titleStatus}
      </span>
    </div>
  );
}
