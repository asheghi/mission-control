import type { DiffOperation } from "./types";

/** The outcome of validating one label addition against the current set. */
export type LabelAddCheck =
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly reason: string };

export interface BoundedDiff {
  readonly operations: readonly DiffOperation[];
  /** True when operations or line text were shortened for rendering. */
  readonly truncated: boolean;
}

/** One block of the markdown-lite the detail view renders. */
export type MarkdownBlock =
  | { readonly kind: "paragraph"; readonly lines: readonly string[] }
  | { readonly kind: "heading"; readonly level: 1 | 2 | 3; readonly text: string }
  | { readonly kind: "list"; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly kind: "quote"; readonly lines: readonly string[] }
  | { readonly kind: "code"; readonly text: string };
