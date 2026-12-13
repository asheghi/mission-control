import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { ITEM_RELATIONSHIP_LABELS, WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import { Avatar, Button, Icon, Kbd, StatusIcon, TypeIcon, cn } from "../../ui";
import type { IconName } from "../../ui";
import { absoluteTime, relativeTime } from "../../lib/dates";
import { useDirectory } from "../../lib/directory";
import { boundDiff, diffLines, parseBlocks, tokenizeInline } from "./helpers";
import { describeHistory, historySentence } from "./activity";
import type { HistoryKind } from "./activity";
import { ATTACHMENT_ACCEPT, filesFromDataTransfer, formatBytes } from "./attachments";
import type { UploadedAttachment } from "./attachments";
import * as api from "../../api.js";
import type { BodyTab, DetailHistoryEntry, DetailItem, DetailParticipant, DetailState, DiffOperation, InlineToken } from "./types";

/** Shown when the participant roster could not be loaded. */
export const ROSTER_UNAVAILABLE_NOTE = "Some assignment or label options could not be loaded.";

/**
 * The label for a work-item type, tolerating a value the domain has no label
 * for. A type the server sends that this build does not know is still shown
 * verbatim rather than rendered as `undefined`.
 */
export function typeLabel(type: string): string {
  return WORK_ITEM_TYPE_LABELS[type as keyof typeof WORK_ITEM_TYPE_LABELS] ?? type;
}

/** The label for a relative relationship name, with the same tolerance. */
function relationshipLabel(name: string): string {
  return ITEM_RELATIONSHIP_LABELS[name as keyof typeof ITEM_RELATIONSHIP_LABELS] ?? name;
}

/** Mirrors the design system's status wording. */
export const STATUS_TEXT: Readonly<Record<string, string>> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };

/** "3 hours ago", with the exact instant on hover and for assistive tech. */
export function TimeAgo({ iso, class: className }: { iso: string; class?: string }) {
  return <time class={cn("dv-time", className)} dateTime={iso} title={absoluteTime(iso)}>{relativeTime(iso)}</time>;
}

/**
 * An attachment rendered inside a body or comment.
 *
 * The bytes are fetched with the bearer token and shown from an object URL
 * rather than pointing `<img>` at the API path. A plain `src` would be requested
 * by the browser without the Authorization header — the token is in
 * localStorage, not a cookie — so the server would answer 401 and the image
 * would simply not appear. Every URL this creates is revoked when the component
 * unmounts, because a blob URL holds its bytes for the life of the document.
 */
function InlineAttachment({ id, alt }: { id: number; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [kind, setKind] = useState<"image" | "video">("image");

  useEffect(() => {
    let cancelled = false;
    let created: string | null = null;
    setState("loading");
    setUrl(null);
    void (async () => {
      try {
        // The media type decides the element, and it comes from the server's
        // stored, sniffed value rather than from the filename.
        const meta = await api.getAttachment(id);
        if (cancelled) return;
        setKind(meta.data.kind === "video" ? "video" : "image");
        const objectUrl = await api.fetchAttachmentObjectUrl(id);
        if (cancelled) {
          api.releaseAttachmentObjectUrl(objectUrl);
          return;
        }
        created = objectUrl;
        setUrl(objectUrl);
        setState("ready");
      } catch {
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
      if (created !== null) api.releaseAttachmentObjectUrl(created);
    };
  }, [id]);

  if (state === "failed") {
    return <span class="attachment-inline is-failed">Attachment {id} could not be shown.</span>;
  }
  if (state === "loading" || url === null) {
    return <span class="attachment-inline is-loading" aria-busy="true">{alt || `Attachment ${id}`}…</span>;
  }
  if (kind === "video") {
    return <video class="attachment-inline" src={url} controls preload="metadata" aria-label={alt || `Attachment ${id}`} />;
  }
  return <img class="attachment-inline" src={url} alt={alt || `Attachment ${id}`} loading="lazy" />;
}

/** Gallery previews are bounded small images, fetched only within a screen of the viewport. */
function AttachmentThumbnail({ id, alt, mediaType, sizeBytes }: { id: number; alt: string; mediaType: string; sizeBytes: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const previewable = mediaType.startsWith("image/") && sizeBytes <= 4 * 1024 * 1024;
  useEffect(() => {
    if (!previewable || container.current === null) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    // One screen of look-ahead: a gallery opened below the fold is ready by
    // the time it is scrolled to, while a long gallery still loads lazily.
    }, { rootMargin: "100% 0px" });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [id, previewable]);
  return <div ref={container} class="attachment-thumbnail">
    {previewable && visible ? <InlineAttachment id={id} alt={alt} /> : (
      <span class="dv-thumb-placeholder">
        <Icon name={mediaType.startsWith("video/") ? "eye" : "paperclip"} size={18} />
        <span>{mediaType.startsWith("video/") ? "Video" : "Image"}</span>
      </span>
    )}
  </div>;
}

/** Plain text with @mentions set off, so a reader sees who was notified. */
function MentionText({ text }: { text: string }) {
  const parts = text.split(/(?<=^|\s)(@[A-Za-z0-9][A-Za-z0-9_.-]*)/);
  if (parts.length === 1) return <>{text}</>;
  return <>{parts.map((part, index) => index % 2 === 1 ? <span key={index} class="dv-mention">{part}</span> : part)}</>;
}

function InlineMarkdown({ token }: { token: InlineToken }) {
  if (token.kind === "text") return <MentionText text={token.text} />;
  if (token.kind === "strong") return <strong>{token.text}</strong>;
  if (token.kind === "em") return <em>{token.text}</em>;
  if (token.kind === "code") return <code translate={false}>{token.text}</code>;
  if (token.kind === "image") return <InlineAttachment id={token.attachmentId} alt={token.text} />;
  return token.link.external
    ? <a href={token.link.href} target="_blank" rel="noopener noreferrer">{token.text}</a>
    : <a href={token.link.href}>{token.text}</a>;
}

function InlineLine({ text }: { text: string }) {
  return <>{tokenizeInline(text, location.origin).map((token, index) => <InlineMarkdown key={index} token={token} />)}</>;
}

/** Markdown-lite: headings, lists, quotes, code fences, and inline syntax. */
export function Markdown({ children }: { children: string }) {
  const blocks = useMemo(() => parseBlocks(children), [children]);
  return (
    <div class="markdown">
      {blocks.map((block, blockIndex) => {
        if (block.kind === "heading") {
          const Tag = block.level === 1 ? "h3" : block.level === 2 ? "h4" : "h5";
          return <Tag key={blockIndex} class={`md-h md-h${block.level}`}><InlineLine text={block.text} /></Tag>;
        }
        if (block.kind === "list") {
          const items = block.items.map((item, itemIndex) => <li key={itemIndex}><InlineLine text={item} /></li>);
          return block.ordered ? <ol key={blockIndex}>{items}</ol> : <ul key={blockIndex}>{items}</ul>;
        }
        if (block.kind === "code") return <pre key={blockIndex} class="md-code"><code translate={false}>{block.text}</code></pre>;
        const lines = block.lines.map((line, lineIndex) => (
          <span key={lineIndex}>{lineIndex > 0 ? <br /> : null}<InlineLine text={line} /></span>
        ));
        return block.kind === "quote" ? <blockquote key={blockIndex}><p>{lines}</p></blockquote> : <p key={blockIndex}>{lines}</p>;
      })}
    </div>
  );
}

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

/**
 * One relationship row in the Links card: status glyph, id, and title, linked
 * to that item's detail route.
 *
 * The type and status are visual affordances, so both facts are pushed into
 * `aria-describedby` text as well — a screen-reader user must not have to
 * infer "Bug / Blocked" from glyphs the link does not own.
 *
 * `relationshipId` is supplied only for a group whose rows can be removed. A
 * hierarchy row has no link id, so it gets no remove button rather than a
 * button that would have to invent one.
 */
export function RelationshipRow({ item, relationshipId, relationshipName, busy, onRemove }: {
  item: DetailItem;
  // Declared as `| undefined` rather than optional: `exactOptionalPropertyTypes`
  // is on, and the caller passes these unconditionally, computing `undefined`
  // for a hierarchy row that has no removable link.
  relationshipId: number | undefined;
  relationshipName: string;
  busy: boolean;
  onRemove: ((relationshipId: number) => void) | undefined;
}) {
  const descriptionId = `relationship-${item.id}-${relationshipName}-description`;
  return (
    <li class={cn("relationship-row dv-link-row", item.status === "done" && "is-done")}>
      <span class="dv-link-status" title={STATUS_TEXT[item.status] ?? item.status}><StatusIcon status={item.status} /></span>
      <a href={`#/item/${item.id}`} aria-describedby={descriptionId}>
        <span class="dv-id">#{item.id}</span>
        <span class="dv-link-title">{item.title}</span>
      </a>
      <span id={descriptionId} class="sr-only">
        Type: {typeLabel(item.type)}. Status: {STATUS_TEXT[item.status] ?? item.status}. Priority P{item.priority}.{item.assignee === null ? " Unassigned." : ` Assigned to ${item.assignee.name}.`}
      </span>
      {relationshipId === undefined || onRemove === undefined ? null : (
        <button
          class="relationship-remove dv-icon-btn dv-reveal"
          type="button"
          aria-label={`Remove ${relationshipLabel(relationshipName)} relationship with item #${item.id} ${item.title}`}
          title="Remove link"
          disabled={busy}
          onClick={() => onRemove(relationshipId)}
        ><Icon name="x" size={14} /></button>
      )}
    </li>
  );
}

function nextTab(key: string, current: BodyTab): BodyTab | null {
  if (key === "ArrowRight" || key === "ArrowLeft") return current === "preview" ? "edit" : "preview";
  if (key === "Home") return "preview";
  if (key === "End") return "edit";
  return null;
}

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

/**
 * Files dropped onto an element, without the browser navigating away.
 *
 * `dragover` must call preventDefault or the drop never fires; `dragleave`
 * fires when moving between child elements, so the highlight is cleared on
 * drop and on a drag that leaves the element entirely.
 */
function useFileDrop(onFiles: (files: File[]) => void, enabled: boolean) {
  const [dragging, setDragging] = useState(false);
  const handlers = {
    onDragOver: (event: DragEvent) => {
      if (!enabled || !event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setDragging(true);
    },
    onDragLeave: (event: DragEvent) => {
      if (!enabled) return;
      // Related target inside the element means this is not a real exit.
      const next = event.relatedTarget as Node | null;
      if (next !== null && (event.currentTarget as Node).contains(next)) return;
      setDragging(false);
    },
    onDrop: (event: DragEvent) => {
      if (!enabled) return;
      event.preventDefault();
      setDragging(false);
      const files = filesFromDataTransfer(event.dataTransfer);
      if (files.length > 0) onFiles(files);
    },
  };
  return { dragging, handlers };
}

/**
 * The attachment gallery for one work item: a drop zone with a file picker,
 * per-file upload progress, and a thumbnail grid of what is attached.
 *
 * Uploads are independent and reported per file, because a batch of screenshots
 * should not fail as a unit and a 200 MB video should not look like one opaque
 * spinner.
 */
export function AttachmentsPanel({ detail }: { detail: DetailState }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = detail.uploads;
  const drop = useFileDrop((files) => void upload.uploadFiles(detail.id ?? 0, files), detail.id !== null && !detail.deleting);

  return (
    <section class="detail-attachments dv-attachments" aria-labelledby="attachments-heading" aria-busy={upload.busy}>
      <h2 id="attachments-heading" class="sr-only">Attachments</h2>
      <div
        class={cn("attachment-drop dv-drop", drop.dragging && "is-dragging")}
        onDragOver={drop.handlers.onDragOver}
        onDragLeave={drop.handlers.onDragLeave}
        onDrop={drop.handlers.onDrop}
      >
        <span class="dv-drop-icon"><Icon name="download" size={18} /></span>
        <span class="dv-drop-text">
          <span>Drop images or videos here, or{" "}
            <label for="detail-attachment-input" class="attachment-pick dv-drop-pick">browse files</label>
          </span>
          <span class="dv-hint">PNG, JPEG, WebP, GIF up to 20 MB · MP4, WebM up to 250 MB. Reference one in markdown to show it inline.</span>
        </span>
        <input
          ref={inputRef}
          id="detail-attachment-input"
          class="sr-only"
          type="file"
          multiple
          accept={ATTACHMENT_ACCEPT}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            // Reset first: picking the same file twice must still fire a change.
            event.currentTarget.value = "";
            if (files.length > 0) void upload.uploadFiles(detail.id ?? 0, files);
          }}
        />
      </div>
      {upload.notice === "" ? null : (
        <div class="attachment-notice dv-inline-notice" role="status">
          <Icon name="alert" size={14} />
          <span>{upload.notice}</span>
          <button type="button" class="dv-icon-btn" aria-label="Dismiss" onClick={upload.dismissNotice}><Icon name="x" size={14} /></button>
        </div>
      )}
      {upload.uploads.length === 0 ? null : (
        <ul class="attachment-uploads dv-uploads">
          {upload.uploads.map((item) => (
            <li class={`attachment-upload is-${item.state}`} key={item.id}>
              <span class="attachment-upload-name">{item.filename}</span>
              <span class="muted">
                {item.state === "failed"
                  ? item.error
                  : item.state === "done"
                    ? "Uploaded"
                    : `${formatBytes(item.loaded)} / ${formatBytes(item.total)}`}
              </span>
              {item.state === "uploading" || item.state === "queued" ? (
                <span class="dv-upload-bar" aria-hidden="true"><span style={`width:${item.total > 0 ? Math.round((item.loaded / item.total) * 100) : 0}%`} /></span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {detail.attachments.length === 0 ? (
        <p class="dv-empty-line">No attachments yet.</p>
      ) : (
        <ul class="attachment-list dv-gallery">
          {detail.attachments.map((attachment) => (
            <li class="attachment-row dv-tile" key={attachment.id}>
              <AttachmentThumbnail id={attachment.id} alt={attachment.filename} mediaType={attachment.mediaType} sizeBytes={attachment.sizeBytes} />
              <div class="dv-tile-meta">
                <a href={attachment.contentPath} title={`Open ${attachment.filename}`} onClick={(event) => { event.preventDefault(); detail.openAttachment(attachment.id); }}>
                  {attachment.filename}
                </a>
                <span class="dv-hint">{attachment.mediaType} · {formatBytes(attachment.sizeBytes)}</span>
              </div>
              <button
                type="button"
                class="dv-icon-btn dv-tile-remove"
                aria-label={`Delete attachment ${attachment.filename}`}
                title="Delete attachment"
                disabled={detail.deleting}
                onClick={() => detail.removeAttachment(attachment.id)}
              ><Icon name="trash" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Markdown references for uploaded files, built from the file/id pairs the hook
 * returns rather than from positions.
 *
 * Uploads complete out of order, so zipping ids against the input array would
 * name a fast file after a slow one and mislabel everything after a failure.
 */
function attachmentReferences(uploaded: readonly UploadedAttachment[]): string {
  return uploaded
    .map((entry) => `![${entry.file.name || "attachment"}](/api/attachments/${entry.id}/content)`)
    .join("\n");
}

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
  const avatarColor = (participant: DetailParticipant): string | undefined =>
    directory.participants.find((candidate) => candidate.id === participant.id)?.avatarColor;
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
            onInput={(event) => detail.setCommentDraft(event.currentTarget.value, event.currentTarget.selectionStart ?? 0)}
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
          <div id={listId} class="mention-list dv-mentions" role="listbox" aria-label="Mention suggestions" hidden={detail.mention === null}>
            {detail.mention?.options.map((participant, index) => {
              const color = avatarColor(participant);
              return (
                <div id={`${listId}-${participant.id}`} class={cn("mention-option", index === detail.mention?.activeIndex && "highlighted")}
                  role="option" aria-selected={index === detail.mention?.activeIndex}
                  key={participant.id} onMouseDown={(event) => { event.preventDefault(); choose(participant); }} onClick={() => choose(participant)}>
                  <Avatar name={participant.name} kind={participant.kind} size="xs" {...(color !== undefined ? { color } : {})} />
                  <span class="dv-mention-name">@{participant.name}</span>
                  {participant.kind === "agent" ? <span class="dv-hint">agent</span> : null}
                </div>
              );
            })}
          </div>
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

/** The small glyph a history line is drawn with. */
export const HISTORY_ICONS: Readonly<Record<HistoryKind, IconName>> = {
  created: "plus",
  title: "pencil",
  body: "list",
  status: "target",
  priority: "chart",
  type: "layers",
  assignee: "user",
  label: "tag",
  parent: "cornerDownRight",
  link: "link",
  due: "calendar",
  estimate: "hash",
  order: "backlog",
  other: "activity",
};

/**
 * One description change. The row's `+n/−n` counts and its diff are both
 * derived from `diffLines`, which builds an O(n·m) LCS table, so neither is
 * computed until the row is actually expanded. A collapsed history of a hundred
 * large edits therefore costs nothing to render.
 */
function HistoryBody({ entry, expanded, onToggle }: { entry: DetailHistoryEntry; expanded: boolean; onToggle: () => void }) {
  const bounded = useMemo(
    () => (expanded ? boundDiff(diffLines(entry.oldValue, entry.newValue)) : null),
    [expanded, entry.oldValue, entry.newValue],
  );
  const operations = bounded?.operations ?? EMPTY_DIFF;
  const added = operations.reduce((total, operation) => operation.type === "add" ? total + 1 : total, 0);
  const removed = operations.reduce((total, operation) => operation.type === "del" ? total + 1 : total, 0);
  const description = describeHistory(entry);
  return (
    <li class="history-diff-group dv-history-item">
      <button class="history-entry diff-row dv-history-row" type="button" aria-expanded={expanded} onClick={onToggle}>
        <span class="dv-event-icon" aria-hidden="true"><Icon name={HISTORY_ICONS[description.kind]} size={12} /></span>
        <span class="dv-history-text">
          <strong>{entry.actorName}</strong> <span class="diff-label">{description.verb}</span>
          {expanded ? <span class="diff-stat"> <span class="diff-stat-add">+{added}</span>{" "}<span class="diff-stat-del">−{removed}</span></span> : <span class="diff-stat dv-hint"> · View changes</span>}
        </span>
        <TimeAgo iso={entry.createdAt} />
        <Icon name={expanded ? "chevronDown" : "chevronRight"} size={14} class="diff-caret" />
      </button>
      <pre class="diff-box" hidden={!expanded} tabIndex={0} aria-label={`Description change by ${entry.actorName}`}>
        {operations.map((operation, index) => <span class={`diff-line ${operation.type}`} key={index}>{operation.type === "add" ? "+" : operation.type === "del" ? "−" : " "} {operation.line}{"\n"}</span>)}
        {/* A shortened view must say so: presenting a clipped diff as the whole
            change would misrepresent what the edit did. */}
        {bounded?.truncated === true ? <span class="diff-truncated muted">…diff truncated for display; open the item history for the full change.</span> : null}
      </pre>
    </li>
  );
}

const EMPTY_DIFF: readonly DiffOperation[] = [];

/**
 * History entries, newest first.
 *
 * The API returns history in chronological order, so the sort is explicit
 * rather than a bare `reverse()`: entries are ordered by `createdAt` descending
 * and ties are broken by id descending. An explicit comparator keeps the newest
 * entry first even if the server ever returns a partially ordered page, and
 * `reverse()` would silently depend on the input already being sorted.
 */
function newestFirst(entries: readonly DetailHistoryEntry[]): readonly DetailHistoryEntry[] {
  return [...entries].sort((left, right) => {
    const leftTime = Date.parse(left.createdAt);
    const rightTime = Date.parse(right.createdAt);
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    return right.id - left.id;
  });
}

/** A before/after value in an expanded history row. */
function HistoryValue({ label, value }: { label: string; value: string | null }) {
  return <div class="dv-history-value"><span class="dv-hint">{label}</span><span class={value === null ? "dv-hint" : undefined}>{value ?? "—"}</span></div>;
}

/** The full audit trail: every change, expandable to its before/after values. */
export function History({ detail }: { detail: DetailState }) {
  const entries = useMemo(() => newestFirst(detail.history), [detail.history]);
  return (
    <section class="detail-history dv-history" aria-labelledby="history-heading">
      <h2 id="history-heading" class="sr-only">History</h2>
      {entries.length === 0 ? <p class="dv-empty-line">No history yet.</p> : (
        <ol class="dv-history-list">
          {entries.map((entry) => {
            if (entry.field === "body" && (typeof entry.oldValue === "string" || typeof entry.newValue === "string")) {
              return <HistoryBody key={entry.id} entry={entry} expanded={detail.expandedHistory.has(entry.id)} onToggle={() => detail.toggleHistory(entry.id)} />;
            }
            const description = describeHistory(entry);
            const expanded = detail.expandedHistory.has(entry.id);
            return (
              <li class="history-diff-group dv-history-item" key={entry.id}>
                <button class="history-entry diff-row dv-history-row" type="button" aria-expanded={expanded} onClick={() => detail.toggleHistory(entry.id)}
                  title={historySentence(entry.actorName, description)}>
                  <span class="dv-event-icon" aria-hidden="true"><Icon name={HISTORY_ICONS[description.kind]} size={12} /></span>
                  <span class="dv-history-text"><strong>{entry.actorName}</strong> {description.verb}<ChangeValues from={description.from} to={description.to} /></span>
                  <TimeAgo iso={entry.createdAt} />
                  <Icon name={expanded ? "chevronDown" : "chevronRight"} size={14} class="diff-caret" />
                </button>
                <div class="history-values dv-history-values" hidden={!expanded}>
                  <HistoryValue label="Field" value={entry.field} />
                  <HistoryValue label="Before" value={entry.oldValue} />
                  <HistoryValue label="After" value={entry.newValue} />
                  <HistoryValue label="When" value={absoluteTime(entry.createdAt)} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** "To do → In progress" as quiet chips; either side may be absent. */
export function ChangeValues({ from, to }: { from: string | null; to: string | null }) {
  if (from === null && to === null) return null;
  return (
    <span class="dv-change">
      {" "}
      {from !== null ? <span class={cn("dv-chip", to !== null && "is-old")}>{from}</span> : null}
      {from !== null && to !== null ? <Icon name="arrowRight" size={12} class="dv-change-arrow" /> : null}
      {to !== null ? <span class="dv-chip">{to}</span> : null}
    </span>
  );
}

/**
 * The view's single polite live region. Every status message is announced here
 * and nowhere else: `detail.announcement` carries the latest one, and the
 * loading/refreshing text is derived, so two regions can never interleave and
 * read the same update twice.
 */
export function DetailStatus({ detail, children }: { detail: DetailState; children?: ComponentChildren }) {
  const message = detail.loading ? "Loading item…" : detail.refreshing ? "Refreshing item…" : detail.announcement || children;
  return <div class="detail-live" role="status" aria-live="polite" aria-atomic="true">{message}</div>;
}

/** The type glyph and id, as the breadcrumb and sub-item rows show them. */
export function ItemKey({ item }: { item: Pick<DetailItem, "id" | "type"> }) {
  return <span class="dv-key"><TypeIcon type={item.type} size={14} /><span class="dv-id">#{item.id}</span></span>;
}
