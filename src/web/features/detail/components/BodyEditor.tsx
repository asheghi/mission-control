import { useRef } from "preact/hooks";
import { Icon } from "../../../ui/icons/Icon";
import { Kbd } from "../../../ui/primitives/Kbd";
import { cn } from "../../../ui/primitives/cn";
import { ATTACHMENT_ACCEPT } from "../attachments/ATTACHMENT_ACCEPT";
import { filesFromDataTransfer } from "../attachments/filesFromDataTransfer";
import type { BodyTab, DetailState } from "../types";
import { attachmentReferences } from "./attachmentReferences";
import { useFileDrop } from "./useFileDrop";
import { Markdown } from "./Markdown";

/**
 * The description: a borderless surface that previews markdown and switches
 * to a plain editor. Clicking empty space in the preview starts editing, so
 * the page behaves like a document rather than a form.
 */
export function BodyEditor({ detail }: { detail: DetailState }) {
  const previewRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bodyFileRef = useRef<HTMLInputElement>(null);

  /** Upload, then append the references to the description draft. */
  const attachToBody = (files: File[]): void => {
    const itemId = detail.id;
    if (itemId === null || files.length === 0) return;
    void detail.uploads.uploadFiles(itemId, files).then((uploaded) => {
      if (uploaded.length === 0) return;
      const references = attachmentReferences(uploaded);
      const next = detail.bodyDraft.trim() === "" ? references : `${detail.bodyDraft}\n\n${references}`;
      detail.setBodyDraft(next);
    });
  };
  const bodyDrop = useFileDrop(attachToBody, detail.id !== null && !detail.deleting);
  const selectTab = (tab: BodyTab, focus = false): void => {
    detail.setBodyTab(tab);
    if (focus) (tab === "preview" ? previewRef.current : editRef.current)?.focus();
  };
  const tabKey = (event: KeyboardEvent, current: BodyTab): void => {
    const tab = nextTab(event.key, current);
    if (tab === null) return;
    event.preventDefault();
    selectTab(tab, true);
  };
  const startEditing = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, img, video, button") || detail.deleting) return;
    if (window.getSelection()?.toString()) return;
    detail.setBodyTab("edit");
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const empty = detail.bodyDraft.trim() === "";
  return (
    <section class="dv-description" aria-labelledby="description-heading">
      <div class="dv-section-head">
        <h2 id="description-heading" class="dv-section-title">Description</h2>
        <span class="dv-save-state">{detail.bodyStatus}</span>
        <div class="dv-segmented" role="tablist" aria-label="Description view">
          <button ref={previewRef} class="dv-segment" type="button" role="tab" id="body-tab-preview" aria-controls="body-panel-preview"
            aria-selected={detail.bodyTab === "preview"} tabIndex={detail.bodyTab === "preview" ? 0 : -1}
            onClick={() => selectTab("preview")} onKeyDown={(event) => tabKey(event, "preview")}><Icon name="eye" size={13} />Preview</button>
          <button ref={editRef} class="dv-segment" type="button" role="tab" id="body-tab-edit" aria-controls="body-panel-edit"
            aria-selected={detail.bodyTab === "edit"} tabIndex={detail.bodyTab === "edit" ? 0 : -1}
            onClick={() => selectTab("edit")} onKeyDown={(event) => tabKey(event, "edit")}><Icon name="pencil" size={13} />Edit</button>
        </div>
      </div>
      <div id="body-panel-preview" class="dv-body-preview" role="tabpanel" aria-labelledby="body-tab-preview" tabIndex={0}
        hidden={detail.bodyTab !== "preview"} onClick={startEditing}>
        <div class={cn("detail-body-text", empty && "is-empty")}>
          {empty ? <div class="markdown"><p class="dv-placeholder">Add a description…</p></div> : <Markdown>{detail.bodyDraft}</Markdown>}
        </div>
      </div>
      <div
        id="body-panel-edit"
        role="tabpanel"
        aria-labelledby="body-tab-edit"
        hidden={detail.bodyTab !== "edit"}
        class={cn("dv-body-edit", bodyDrop.dragging && "is-dragging")}
        onDragOver={bodyDrop.handlers.onDragOver}
        onDragLeave={bodyDrop.handlers.onDragLeave}
        onDrop={bodyDrop.handlers.onDrop}
      >
        <label class="sr-only" for="detail-body-input">Edit description</label>
        <textarea ref={inputRef} id="detail-body-input" class="body-editor dv-body-input" rows={8} value={detail.bodyDraft}
          maxLength={100_000}
          name="description"
          placeholder="Describe the work. Markdown-lite: *italic*, **bold**, `code`, [links](url). Paste or drop images."
          onFocus={() => detail.setBodyFocused(true)}
          onBlur={() => { detail.setBodyFocused(false); void detail.flushBody(); }}
          onInput={(event) => detail.setBodyDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
              event.preventDefault();
              selectTab("preview", true);
            }
          }}
          onPaste={(event) => {
            const files = filesFromDataTransfer(event.clipboardData);
            if (files.length === 0) return;
            event.preventDefault();
            attachToBody(files);
          }} />
        <div class="dv-body-foot">
          <input
            ref={bodyFileRef}
            id="detail-body-file"
            class="sr-only"
            type="file"
            multiple
            accept={ATTACHMENT_ACCEPT}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              attachToBody(files);
            }}
          />
          <label for="detail-body-file" class="attachment-pick attachment-pick-inline dv-pick"><Icon name="paperclip" size={14} />Attach</label>
          <span class="dv-hint"><Kbd>Esc</Kbd> to preview</span>
        </div>
      </div>
    </section>
  );
}

function nextTab(key: string, current: BodyTab): BodyTab | null {
  if (key === "ArrowRight" || key === "ArrowLeft") return current === "preview" ? "edit" : "preview";
  if (key === "Home") return "preview";
  if (key === "End") return "edit";
  return null;
}
