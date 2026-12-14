import { useState } from "preact/hooks";
import { filesFromDataTransfer } from "../attachments/filesFromDataTransfer";

/**
 * Files dropped onto an element, without the browser navigating away.
 *
 * `dragover` must call preventDefault or the drop never fires; `dragleave`
 * fires when moving between child elements, so the highlight is cleared on
 * drop and on a drag that leaves the element entirely.
 */
export function useFileDrop(onFiles: (files: File[]) => void, enabled: boolean) {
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
