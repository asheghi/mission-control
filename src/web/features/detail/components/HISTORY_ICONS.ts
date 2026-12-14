import type { IconName } from "../../../ui/icons/Icon";
import type { HistoryKind } from "../activity";

/** The small glyph a history line is drawn with. */
export const HISTORY_ICONS: Readonly<Record<HistoryKind, IconName>> = {
  created: "plus",
  title: "pencil",
  body: "list",
  status: "target",
  priority: "chart",
  type: "layers",
  assignee: "user",
  label: "tag",
  parent: "cornerDownRight",
  link: "link",
  due: "calendar",
  estimate: "hash",
  order: "backlog",
  other: "activity",
};
