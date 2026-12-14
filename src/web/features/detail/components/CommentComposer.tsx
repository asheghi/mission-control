import { useRef } from "preact/hooks";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { Kbd } from "../../../ui/primitives/Kbd";
import { cn } from "../../../ui/primitives/cn";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { ATTACHMENT_ACCEPT } from "../attachments/ATTACHMENT_ACCEPT";
import { filesFromDataTransfer } from "../attachments/filesFromDataTransfer";
import type { DetailParticipant, DetailState } from "../types";
import { attachmentReferences } from "./attachmentReferences";
import { MentionList } from "./MentionList";
import { useFileDrop } from "./useFileDrop";

export function CommentComposer({ detail }: { detail: DetailState }) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listId = `mention-options-${detail.id ?? "unknown"}`;
  const directory = useDirectory();
  const me = directory.me;

  /**
   * Upload pasted or dropped files, then append their references to the draft.
   *
   * Only successfully uploaded files are referenced: inserting a link to an
   * upload that failed would put a broken image in the comment.
   */
  const attach = (files: File[]): void => {
    const itemId = detail.id;
    if (itemId === null || files.length === 0) return;
    void detail.uploads.uploadFiles(itemId, files).then((uploaded) => {
      if (uploaded.length === 0) return;
      const references = attachmentReferences(uploaded);
      const next = detail.commentDraft.trim() === "" ? references : `${detail.commentDraft}\n${references}`;
      detail.setCommentDraft(next, next.length);
    });
  };

  const drop = useFileDrop(attach, detail.id !== null && !detail.commentBusy);
  /**
   * Insert the mention and keep the textarea focused with the caret after it.
   *
   * The option element receives both `mousedown` and `click`, and the textarea
   * also handles Enter/Tab, so this can run twice for one selection. It is
   * idempotent: `chooseMention` inserts only while the trigger is still present
   * in the current draft, so a second call in the same tick is a no-op rather
   * than a duplicate insertion.
   */
  const choose = (participant: DetailParticipant): void => {
    const inserted = detail.chooseMention(participant);
    if (inserted === null) return;
    const input = inputRef.current;
    if (input === null) return;
    input.focus();
    input.setSelectionRange(inserted.caret, inserted.caret);
  };
  const activeOption = detail.mention?.options[detail.mention.activeIndex];
  return (
    <div class="dv-composer-row">
      <span class="dv-gutter" aria-hidden="true">
        {me === null ? <span class="ui-avatar ui-avatar-md ui-avatar-empty"><Icon name="user" size={14} /></span>
          : <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="md" />}
      </span>
      <form
        class={cn("composer dv-composer", drop.dragging && "is-dragging")}
        onSubmit={(event) => { event.preventDefault(); detail.submitComment(); }}
        onDragOver={drop.handlers.onDragOver}
        onDragLeave={drop.handlers.onDragLeave}
        onDrop={drop.handlers.onDrop}
      >
        <label for="detail-comment" class="sr-only">Add a comment</label>
        <div class="dv-composer-field">
          <textarea
            ref={inputRef}
            id="detail-comment"
            class="dv-composer-input"
            rows={2}
            name="comment"
            maxLength={100_000}
            value={detail.commentDraft}
            placeholder="Leave a comment… Use @ to mention someone."
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={detail.mention !== null}
            aria-controls={listId}
            aria-activedescendant={activeOption === undefined ? undefined : `${listId}-${activeOption.id}`}
            onInput={(event) => detail.setCommentDraft(event.currentTarget.value, event.currentTarget.selectionStart)}
            onPaste={(event) => {
              // Pasting a screenshot is the common case; text paste is untouched.
              const files = filesFromDataTransfer(event.clipboardData);
              if (files.length === 0) return;
              event.preventDefault();
              attach(files);
            }}
            onKeyDown={(event) => {
              if (detail.mention !== null) {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  detail.moveMention(event.key === "ArrowDown" ? 1 : -1);
                  return;
                }
                if ((event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) && activeOption !== undefined) {
                  event.preventDefault();
                  choose(activeOption);
                  return;
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  detail.closeMention();
                  return;
                }
              }
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                detail.submitComment();
              }
            }}
          />
          <MentionList detail={detail} listId={listId} onChoose={choose} />
        </div>
        <div class="composer-actions dv-composer-actions">
          <input
            ref={fileRef}
            id="detail-comment-file"
            class="sr-only"
            type="file"
            multiple
            accept={ATTACHMENT_ACCEPT}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              attach(files);
            }}
          />
          <label for="detail-comment-file" class="attachment-pick attachment-pick-inline dv-pick" title="Attach images or videos"><Icon name="paperclip" size={14} /><span>Attach</span></label>
          <span class="dv-hint dv-composer-hint"><Kbd>Ctrl</Kbd><Kbd>↵</Kbd> to post</span>
          <Button size="sm" type="submit" icon="send" loading={detail.commentBusy} disabled={detail.commentDraft.trim() === ""}>
            {detail.commentBusy ? "Posting…" : "Comment"}
          </Button>
        </div>
      </form>
    </div>
  );
}
