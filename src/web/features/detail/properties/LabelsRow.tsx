import { Icon } from "../../../ui/icons/Icon";
import { LabelBadge } from "../../../ui/work/LabelBadge";
import { LabelPicker } from "../../../ui/work/LabelPicker";
import { PropertyTrigger } from "../../../ui/work/PropertyTrigger";
import { cn } from "../../../ui/primitives/cn";
import type { LabelSummary } from "../../../lib/types";
import type { DetailItem, DetailState } from "../types";
import { PropertyRow } from "./PropertyRow";

/** The item's labels, each removable, with a picker to edit the set. */
export function LabelsRow({ detail, item }: { readonly detail: DetailState; readonly item: DetailItem }) {
  const labelFor = (name: string, index: number): LabelSummary =>
    detail.labels.find((label) => label.name === name)
      ?? item.labels.find((label) => label.name === name)
      ?? { id: -1 - index, name, color: "var(--muted-foreground)" };
  return (
    <PropertyRow label="Labels">
      <div class="dv-labels" aria-busy={detail.labelsBusy}>
        {detail.selectedLabelNames.map((name, index) => (
          <LabelBadge key={name} label={labelFor(name, index)} onRemove={() => detail.removeLabel(name)} />
        ))}
        <LabelPicker value={detail.selectedLabelNames} onChange={(names) => detail.setLabelNames(names)} trigger={(props) => (
          <PropertyTrigger triggerProps={props} label="Edit labels" class={cn("dv-label-add", detail.selectedLabelNames.length > 0 && "is-icon")}>
            <Icon name={detail.selectedLabelNames.length === 0 ? "tag" : "plus"} size={14} />
            {detail.selectedLabelNames.length === 0 ? <span class="muted">Add label</span> : null}
          </PropertyTrigger>
        )} />
      </div>
    </PropertyRow>
  );
}
