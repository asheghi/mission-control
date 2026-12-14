import { Icon } from "../../../ui/icons/Icon";
import type { Directory } from "../../../lib/directory/directoryTypes";
import { FilterMenu } from "./FilterMenu";

export function LabelFilterMenu({ value, directory, onChange }: { value: number | "any"; directory: Directory; onChange: (value: number | "any") => void }) {
  const label = value === "any" ? null : directory.labels.find((entry) => entry.id === value) ?? null;
  return (
    <FilterMenu
      icon="tag"
      name="Label"
      valueLabel={value === "any" ? null : label === null ? `#${value}` : <><span class="label-dot" style={`background:${label.color}`} />{label.name}</>}
      placeholder="Filter by label…"
      onClear={() => onChange("any")}
      items={[
        { id: "any", label: "Any label", selected: value === "any", icon: <Icon name="tag" size={14} />, onSelect: () => onChange("any") },
        ...directory.labels.map((entry) => ({
          id: `l${entry.id}`,
          label: entry.name,
          selected: entry.id === value,
          icon: <span class="label-dot" style={`background:${entry.color}`} />,
          onSelect: () => onChange(entry.id),
        })),
      ]}
    />
  );
}
