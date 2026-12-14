import { TypeIcon } from "../../../ui/work/TypeIcon";
import type { DetailItem } from "../types";

/** The type glyph and id, as the breadcrumb and sub-item rows show them. */
export function ItemKey({ item }: { item: Pick<DetailItem, "id" | "type"> }) {
  return <span class="dv-key"><TypeIcon type={item.type} size={14} /><span class="dv-id">#{item.id}</span></span>;
}
