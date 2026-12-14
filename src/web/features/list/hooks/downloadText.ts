/** Save text as a file via a temporary object URL and `<a download>`. */
export function downloadText(text: string, filename: string, type: string): void {
  // A BOM makes Excel read the file as UTF-8 instead of the system codepage.
  const blob = new Blob(["﻿", text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
