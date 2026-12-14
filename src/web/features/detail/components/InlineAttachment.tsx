import { useEffect, useState } from "preact/hooks";
import { fetchAttachmentObjectUrl } from "../../../api/fetchAttachmentObjectUrl";
import { isRecord } from "../../../lib/isRecord";
import { getAttachment } from "../../../api/getAttachment";
import { releaseAttachmentObjectUrl } from "../../../api/releaseAttachmentObjectUrl";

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
export function InlineAttachment({ id, alt }: { id: number; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [kind, setKind] = useState<"image" | "video">("image");

  useEffect(() => {
    const live = { cancelled: false };
    const cancelled = (): boolean => live.cancelled;
    let created: string | null = null;
    setState("loading");
    setUrl(null);
    void (async () => {
      try {
        // The media type decides the element, and it comes from the server's
        // stored, sniffed value rather than from the filename.
        const meta = await getAttachment(id);
        if (cancelled()) return;
        setKind(isRecord(meta.data) && meta.data["kind"] === "video" ? "video" : "image");
        const objectUrl = await fetchAttachmentObjectUrl(id);
        if (cancelled()) {
          releaseAttachmentObjectUrl(objectUrl);
          return;
        }
        created = objectUrl;
        setUrl(objectUrl);
        setState("ready");
      } catch {
        if (!cancelled()) setState("failed");
      }
    })();
    return () => {
      live.cancelled = true;
      if (created !== null) releaseAttachmentObjectUrl(created);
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
