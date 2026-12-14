import type { FileSpec } from "./selectFilesScript";

/** Paste files into an element, as a screenshot paste arrives. */
export function pasteFilesScript(selector: string, files: readonly FileSpec[]): string {
  return `(() => {
    const target = document.querySelector(${JSON.stringify(selector)});
    if (target === null) return "missing target";
    const transfer = new DataTransfer();
    for (const spec of ${JSON.stringify(files)}) {
      const bytes = Uint8Array.from(atob(spec.base64), (c) => c.charCodeAt(0));
      transfer.items.add(new File([bytes], spec.name, { type: spec.type }));
    }
    target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
    return "pasted";
  })()`;
}
