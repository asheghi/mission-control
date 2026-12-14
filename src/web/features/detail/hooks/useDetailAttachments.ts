import { useCallback } from "preact/hooks";
import { deleteAttachment } from "../../../api/deleteAttachment";
import { fetchAttachmentObjectUrl } from "../../../api/fetchAttachmentObjectUrl";
import { releaseAttachmentObjectUrl } from "../../../api/releaseAttachmentObjectUrl";
import { publicErrorMessage } from "../../../public-errors/publicErrorMessage";
import { useAttachmentUpload } from "../attachments/useAttachmentUpload";
import type { DetailContext } from "./context";

/** Uploads, full-size viewing, and deletion of the item's attachments. */
export function useDetailAttachments({ session, notices, refresh }: DetailContext) {
  const { active, failAuthentication } = session;
  const { setNotice } = notices;
  const uploads = useAttachmentUpload(() => { void refresh(true); });

  /**
   * Show one attachment at full size.
   *
   * The bytes are fetched with the token and opened as a blob URL, because a
   * direct navigation to the API path would be requested without the
   * Authorization header. The URL is revoked on the next tick: the browser has
   * already taken what it needs for the new tab.
   */
  const openAttachment = useCallback((attachmentId: number): void => {
    void (async () => {
      try {
        const url = await fetchAttachmentObjectUrl(attachmentId);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => releaseAttachmentObjectUrl(url), 60_000);
      } catch {
        setNotice("That attachment could not be opened.", "error");
      }
    })();
  }, [setNotice]);

  const removeAttachment = useCallback((attachmentId: number): void => {
    void (async () => {
      try {
        await deleteAttachment(attachmentId);
        if (!active()) return;
        setNotice("Attachment deleted.", "success");
        void refresh(true);
      } catch (error: unknown) {
        if (failAuthentication(error)) return;
        setNotice(publicErrorMessage(error), "error");
      }
    })();
  }, [active, failAuthentication, refresh, setNotice]);

  return { uploads, openAttachment, removeAttachment };
}
