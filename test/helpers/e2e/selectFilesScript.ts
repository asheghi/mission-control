export interface FileSpec {
  readonly name: string;
  readonly type: string;
  readonly base64: string;
}

/**
 * Select files into a hidden `<input type=file>` the way a file picker does.
 *
 * `input.files` is read-only, so it is redefined with a `DataTransfer`'s list —
 * the same thing the browser does when a user picks a file — and then the
 * `change` event the component listens for is dispatched.
 */
export function selectFilesScript(selector: string, files: readonly FileSpec[]): string {
  return `(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    if (input === null) return "missing input";
    const transfer = new DataTransfer();
    for (const spec of ${JSON.stringify(files)}) {
      const bytes = Uint8Array.from(atob(spec.base64), (c) => c.charCodeAt(0));
      transfer.items.add(new File([bytes], spec.name, { type: spec.type }));
    }
    Object.defineProperty(input, "files", { value: transfer.files, configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return "selected";
  })()`;
}
