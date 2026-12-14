import type { WorkItemType } from "../../domain/types";

/**
 * One-character marks for the four work-item types.
 *
 * The type chip must be distinguishable *without* colour: a greyscale display,
 * a colour-blind reader, and a text-only transcript all get the same fact from
 * the mark and the label that a sighted user gets from the chip's palette.
 */
export const WORK_ITEM_TYPE_MARKS: Readonly<Record<WorkItemType, string>> = {
  feature: "F",
  user_story: "S",
  bug: "B",
  task: "T",
};
