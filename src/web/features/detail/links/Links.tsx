import { useRef } from "preact/hooks";
import { ITEM_RELATIONSHIP_LABELS } from "../../../../domain/types/ITEM_RELATIONSHIP_LABELS";
import { Icon } from "../../../ui/icons/Icon";
import { RelationshipRow } from "../components/RelationshipRow";
import { DETAIL_RELATIONSHIP_GROUPS } from "../constants/DETAIL_RELATIONSHIP_GROUPS";
import type { DetailState } from "../types";

/** Populated relationship groups. Parent and sub-items have their own homes. */
export function Links({ detail, onAdd }: { detail: DetailState; onAdd: (trigger: HTMLElement | null) => void }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const busy = detail.relationshipsBusy || detail.deleting;
  const hasLinks = detail.duplicateOf !== null || DETAIL_RELATIONSHIP_GROUPS.some((group) => detail[group.key].length > 0);
  return (
    <section class="detail-relationships dv-card dv-links" aria-labelledby="detail-relationships-heading" aria-busy={busy}>
      <div class="dv-card-head">
        <h2 id="detail-relationships-heading" class="dv-card-title">Links</h2>
        <button ref={trigger} class="detail-add-link dv-icon-btn" type="button" aria-label="Add link" title="Add link" disabled={busy}
          onClick={() => onAdd(trigger.current)}>
          <Icon name="plus" size={15} />
        </button>
      </div>
      {!hasLinks ? <p class="dv-empty-line">No links.</p> : null}
      {DETAIL_RELATIONSHIP_GROUPS.map((group) => detail[group.key].length === 0 ? null : (
        <div class={`relationship-group relationship-${group.key}`} key={group.key}>
          <h3 class="dv-group-title">{ITEM_RELATIONSHIP_LABELS[group.name]}</h3>
          <ul class="relationship-list dv-link-list">
            {detail[group.key].map((link) => (
              <RelationshipRow key={link.id} item={link.item} relationshipName={group.name}
                relationshipId={group.removable ? link.id : undefined}
                onRemove={group.removable ? detail.removeRelationship : undefined} busy={busy} />
            ))}
          </ul>
        </div>
      ))}
      {detail.duplicateOf === null ? null : (
        <div class="relationship-group relationship-duplicate-of">
          <h3 class="dv-group-title">Duplicate of</h3>
          <ul class="relationship-list dv-link-list">
            <RelationshipRow item={detail.duplicateOf.item} relationshipName="duplicate_of" relationshipId={detail.duplicateOf.id} onRemove={detail.removeRelationship} busy={busy} />
          </ul>
        </div>
      )}
    </section>
  );
}
