import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../ui/icons/Icon";
import { cn } from "../../../ui/primitives/cn";
import { ATTACHMENT_ACCEPT } from "../attachments/ATTACHMENT_ACCEPT";
import { formatBytes } from "../attachments/formatBytes";
import type { DetailState } from "../types";
import { useFileDrop } from "./useFileDrop";
import { InlineAttachment } from "./InlineAttachment";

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
