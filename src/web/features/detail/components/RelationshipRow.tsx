import { ITEM_RELATIONSHIP_LABELS } from "../../../../domain/types/ITEM_RELATIONSHIP_LABELS";
import { Icon } from "../../../ui/icons/Icon";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { cn } from "../../../ui/primitives/cn";
import type { DetailItem } from "../types";
import { STATUS_TEXT } from "./STATUS_TEXT";
import { typeLabel } from "./typeLabel";

/**
 * One relationship row in the Links card: status glyph, id, and title, linked
 * to that item's detail route.
 *
 * The type and status are visual affordances, so both facts are pushed into
 * `aria-describedby` text as well — a screen-reader user must not have to
 * infer "Bug / Blocked" from glyphs the link does not own.
 *
 * `relationshipId` is supplied only for a group whose rows can be removed. A
 * hierarchy row has no link id, so it gets no remove button rather than a
 * button that would have to invent one.
 */
export function RelationshipRow({ item, relationshipId, relationshipName, busy, onRemove }: {
  item: DetailItem;
  // Declared as `| undefined` rather than optional: `exactOptionalPropertyTypes`
  // is on, and the caller passes these unconditionally, computing `undefined`
  // for a hierarchy row that has no removable link.
  relationshipId: number | undefined;
  relationshipName: string;
  busy: boolean;
  onRemove: ((relationshipId: number) => void) | undefined;
}) {
  const descriptionId = `relationship-${item.id}-${relationshipName}-description`;
  return (
    <li class={cn("relationship-row dv-link-row", item.status === "done" && "is-done")}>
      <span class="dv-link-status" title={STATUS_TEXT[item.status] ?? item.status}><StatusIcon status={item.status} /></span>
      <a href={`#/item/${item.id}`} aria-describedby={descriptionId}>
        <span class="dv-id">#{item.id}</span>
        <span class="dv-link-title">{item.title}</span>
      </a>
      <span id={descriptionId} class="sr-only">
        Type: {typeLabel(item.type)}. Status: {STATUS_TEXT[item.status] ?? item.status}. Priority P{item.priority}.{item.assignee === null ? " Unassigned." : ` Assigned to ${item.assignee.name}.`}
      </span>
      {relationshipId === undefined || onRemove === undefined ? null : (
        <button
          class="relationship-remove dv-icon-btn dv-reveal"
          type="button"
          aria-label={`Remove ${relationshipLabel(relationshipName)} relationship with item #${item.id} ${item.title}`}
          title="Remove link"
          disabled={busy}
          onClick={() => onRemove(relationshipId)}
        ><Icon name="x" size={14} /></button>
      )}
    </li>
  );
}

/** The label for a relative relationship name, with the same tolerance. */
function relationshipLabel(name: string): string {
  return (ITEM_RELATIONSHIP_LABELS as Readonly<Record<string, string>>)[name] ?? name;
}
