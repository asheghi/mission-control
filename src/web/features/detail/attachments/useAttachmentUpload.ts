import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { isRecord } from "../../../lib/isRecord";
import { releaseAllAttachmentObjectUrls } from "../../../api/releaseAllAttachmentObjectUrls";
import { uploadItemAttachment } from "../../../api/uploadItemAttachment";
import type { AttachmentUploadState, UploadItem, UploadedAttachment } from "../attachments";
import { MAX_CONCURRENT_UPLOADS } from "./MAX_CONCURRENT_UPLOADS";
import { rejectUnsupported } from "./rejectUnsupported";
import { useUploadSlots } from "./useUploadSlots";

export function useAttachmentUpload(onUploaded: () => void): AttachmentUploadState {
  const [uploads, setUploads] = useState<readonly UploadItem[]>([]);
  const [notice, setNotice] = useState("");
  const mountedRef = useRef(true);
  const isMounted = (): boolean => mountedRef.current;
  /**
   * Every in-flight request, so unmount can actually cancel them.
   *
   * Dropping state updates is not enough: an aborted page would otherwise keep
   * streaming megabytes to the server for a view nobody is looking at.
   */
  const controllersRef = useRef(new Set<AbortController>());
  const uploadedRef = useRef(onUploaded);
  uploadedRef.current = onUploaded;

  useEffect(
    () => () => {
      mountedRef.current = false;
      for (const controller of controllersRef.current) controller.abort();
      controllersRef.current.clear();
      // Object URLs outlive a component unless they are released; a sign-out
      // must not leave decoded media reachable.
      releaseAllAttachmentObjectUrls();
    },
    [],
  );

  const { acquireSlot, releaseSlot } = useUploadSlots();

  const update = useCallback((id: string, patch: Partial<UploadItem>) => {
    setUploads((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }, []);

  const uploadFiles = useCallback(
    async (itemId: number, files: readonly File[]): Promise<readonly UploadedAttachment[]> => {
      const { accepted, rejected } = rejectUnsupported(files);
      if (rejected.length > 0) {
        setNotice(rejected.join(" "));
      } else {
        setNotice("");
      }
      if (accepted.length === 0) return [];

      // Seed every entry as queued so the UI shows the whole batch immediately,
      // then run them through a small worker pool.
      const queued: UploadItem[] = accepted.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        filename: file.name || "attachment",
        loaded: 0,
        total: file.size,
        state: "queued" as const,
        error: "",
      }));
      setUploads((current) => [...current, ...queued]);

      // Results are written by source index, so a file's attachment id is
      // recorded against that file regardless of the order uploads complete in.
      const results: Array<UploadedAttachment | null> = queued.map(() => null);
      let cursor = 0;
      const runOne = async (index: number): Promise<void> => {
        const entry = queued[index];
        const file = accepted[index];
        if (entry === undefined || file === undefined) return;
        if (!isMounted()) return;
        update(entry.id, { state: "uploading" });
        const controller = new AbortController();
        controllersRef.current.add(controller);
        try {
          const attachment = await uploadItemAttachment(itemId, file, {
            signal: controller.signal,
            onProgress: (progress: { loaded: number; total: number }) =>
              update(entry.id, { loaded: progress.loaded, total: progress.total }),
          });
          if (!isMounted()) return;
          if (!isRecord(attachment) || typeof attachment["id"] !== "number") throw new Error("The upload failed.");
          results[index] = { file, id: attachment["id"] };
          update(entry.id, { state: "done", loaded: file.size, total: file.size });
        } catch (error) {
          if (!isMounted()) return;
          update(entry.id, {
            state: "failed",
            error: error instanceof Error ? error.message : "The upload failed.",
          });
        } finally {
          controllersRef.current.delete(controller);
        }
      };

      // Every queued file goes through the hook's shared slots, so several
      // batches started close together cannot each open their own set of
      // uploads and exceed the bound between them.
      const workers = Array.from({ length: Math.min(MAX_CONCURRENT_UPLOADS, queued.length) }, async () => {
        for (;;) {
          const index = cursor;
          cursor += 1;
          if (index >= queued.length) return;
          if (!isMounted()) return;
          await acquireSlot();
          try {
            if (!isMounted()) return;
            await runOne(index);
          } finally {
            releaseSlot();
          }
        }
      });
      await Promise.all(workers);
      const uploaded = results.filter((entry): entry is UploadedAttachment => entry !== null);
      if (!isMounted()) return uploaded;
      uploadedRef.current();
      return uploaded;
    },
    [acquireSlot, releaseSlot, update],
  );

  const busy = uploads.some((item) => item.state === "queued" || item.state === "uploading");

  // Settled uploads are cleared once nothing is in flight, so the panel does
  // not accumulate a row per file for the life of the page. Failures stay
  // visible until the user dismisses them.
  useEffect(() => {
    if (busy) return;
    const timer = setTimeout(() => {
      setUploads((current) => current.filter((item) => item.state === "failed"));
    }, 4000);
    return () => clearTimeout(timer);
  }, [busy]);

  return {
    uploads,
    busy,
    notice,
    dismissNotice: () => setNotice(""),
    uploadFiles,
    rejectUnsupported,
  };
}
