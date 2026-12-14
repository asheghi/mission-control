/** Files carried by a paste or drop, ignoring everything else. */
export function filesFromDataTransfer(transfer: { readonly files?: FileList | null; readonly items?: DataTransferItemList | null } | null): File[] {
  if (transfer === null) return [];
  const out: File[] = [];
  if (transfer.files !== undefined && transfer.files !== null && transfer.files.length > 0) {
    for (const file of Array.from(transfer.files)) out.push(file);
    return out;
  }
  // Some sources expose dropped media only through `items`.
  for (const item of Array.from(transfer.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file !== null) out.push(file);
  }
  return out;
}
