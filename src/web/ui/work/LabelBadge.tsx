import { Icon } from "../icons/Icon";
import type { LabelSummary } from "../../lib/types";

export function LabelBadge({ label, onRemove }: { label: LabelSummary; onRemove?: () => void }) {
  return (
    <span class="label-badge" title={label.name}>
      <span class="label-dot" style={`background:${label.color}`} />
      <span class="label-name">{label.name}</span>
      {onRemove !== undefined ? (
        <button type="button" class="label-remove" aria-label={`Remove label ${label.name}`} onClick={onRemove}>
          <Icon name="x" size={11} />
        </button>
      ) : null}
    </span>
  );
}
