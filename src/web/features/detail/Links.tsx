import type { DETAIL_ADD_RELATIONSHIP_NAMES } from "./constants/DETAIL_ADD_RELATIONSHIP_NAMES";

/** What the add-link dialog can create: a relationship, a parent, or a new child. */
export type LinkDialogName = (typeof DETAIL_ADD_RELATIONSHIP_NAMES)[number] | "parent" | "new_child";

export interface LinkDialogRequest {
  readonly name: LinkDialogName;
  /** Focus returns here when the dialog closes. */
  readonly returnFocus: HTMLElement | null;
}
