import { useRef } from "preact/hooks";
import { Icon } from "../../../ui/icons/Icon";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import type { DetailItem, DetailState } from "../types";
import { PropertyRow } from "./PropertyRow";

interface ParentRowProps {
  readonly detail: DetailState;
  readonly item: DetailItem;
  readonly busy: boolean;
  readonly onChangeParent: (trigger: HTMLElement | null) => void;
}

/** The parent link, with set / change / remove controls. */
export function ParentRow({ detail, item, busy, onChangeParent }: ParentRowProps) {
  const parentButton = useRef<HTMLButtonElement>(null);
  return (
    <PropertyRow label="Parent">
      <div class="dv-parent">
        {detail.parent === null ? (
          <button ref={parentButton} type="button" class="property-trigger property-trigger-ghost" disabled={busy || detail.relationshipsBusy}
            onClick={() => onChangeParent(parentButton.current)}>
            <Icon name="cornerDownRight" size={14} class="muted" /><span class="muted">Set parent</span>
          </button>
        ) : (
          <>
            <a class="dv-parent-link" href={`#/item/${detail.parent.id}`} title={detail.parent.title}>
              <TypeIcon type={detail.parent.type} size={14} />
              <span class="dv-id">#{detail.parent.id}</span>
              <span class="dv-parent-title">{detail.parent.title}</span>
            </a>
            <span class="dv-parent-actions">
              <button ref={parentButton} type="button" class="dv-icon-btn" aria-label="Change parent" title="Change parent"
                disabled={busy || detail.relationshipsBusy} onClick={() => onChangeParent(parentButton.current)}>
                <Icon name="pencil" size={13} />
              </button>
              {item.type === "task" ? null : (
                <button type="button" class="dv-icon-btn" aria-label="Remove parent" title="Remove parent"
                  disabled={busy || detail.relationshipsBusy} onClick={() => void detail.setParent(null)}>
                  <Icon name="x" size={14} />
                </button>
              )}
            </span>
          </>
        )}
      </div>
    </PropertyRow>
  );
}
