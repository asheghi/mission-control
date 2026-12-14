import type { DiffOperation } from "../types";

export function diffLines(oldText: string | null | undefined, newText: string | null | undefined): readonly DiffOperation[] {
  const before = (oldText ?? "").split("\n");
  const after = (newText ?? "").split("\n");
  const n = before.length;
  const m = after.length;
  // Division-based bounds avoid overflowing a product, while the dimension cap
  // also bounds typed-array/object overhead for very tall one-column diffs.
  if (n > 4_096 || m > 4_096 || n + 1 > Math.floor(LCS_CELL_BUDGET / (m + 1))) return fallbackDiff(before, after);

  const rows = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    const row = rows[i];
    const nextRow = rows[i + 1];
    if (row === undefined || nextRow === undefined) return fallbackDiff(before, after);
    for (let j = m - 1; j >= 0; j -= 1) {
      row[j] = before[i] === after[j]
        ? (nextRow[j + 1] ?? 0) + 1
        : Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
    }
  }

  const operations: DiffOperation[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const oldLine = before[i] ?? "";
    const newLine = after[j] ?? "";
    if (oldLine === newLine) {
      operations.push({ type: "ctx", line: oldLine });
      i += 1;
      j += 1;
    } else if ((rows[i + 1]?.[j] ?? 0) >= (rows[i]?.[j + 1] ?? 0)) {
      operations.push({ type: "del", line: oldLine });
      i += 1;
    } else {
      operations.push({ type: "add", line: newLine });
      j += 1;
    }
  }
  while (i < n) operations.push({ type: "del", line: before[i++] ?? "" });
  while (j < m) operations.push({ type: "add", line: after[j++] ?? "" });
  return operations;
}

const LCS_CELL_BUDGET = 400_000;

function fallbackDiff(before: readonly string[], after: readonly string[]): readonly DiffOperation[] {
  return [
    ...before.map((line): DiffOperation => ({ type: "del", line })),
    ...after.map((line): DiffOperation => ({ type: "add", line })),
  ];
}
