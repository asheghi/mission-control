import { refreshLabels } from "../../lib/directory/refreshLabels";
import { createLabel } from "../../api/createLabel";
import { suggestLabelColor } from "../../lib/directory/suggestLabelColor";
import { useDirectory } from "../../lib/directory/useDirectory";
import { Icon } from "../icons/Icon";
import { Command } from "../overlays/Command";
import { Popover } from "../overlays/Popover";
import { toast } from "../toast/toast";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";

/** Multi-select label picker with inline "create label". `value` is label names. */
export function LabelPicker({ value, onChange, trigger, align }: PickerProps<readonly string[]>) {
  const directory = useDirectory();
  const selected = new Set(value.map((name) => name.toLowerCase()));
  const toggle = (name: string): void => {
    const lowered = name.toLowerCase();
    onChange(selected.has(lowered) ? value.filter((entry) => entry.toLowerCase() !== lowered) : [...value, name]);
  };
  const create = async (name: string): Promise<void> => {
    try {
      await createLabel({ name, color: suggestLabelColor(name) });
      await refreshLabels();
      onChange([...value, name]);
    } catch (error) {
      toast.error("Could not create label", error instanceof Error ? error.message : undefined);
    }
  };
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={260}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label="Labels">
          <Icon name="tag" size={14} />
          <span>{value.length === 0 ? "Add label" : `${value.length} label${value.length === 1 ? "" : "s"}`}</span>
        </PropertyTrigger>
      ))}
    >
      <Command
        placeholder="Search or create label…"
        emptyText="No labels match."
        items={directory.labels.map((label) => ({
          id: `l${label.id}`,
          label: label.name,
          icon: <span class="label-dot" style={`background:${label.color}`} />,
          selected: selected.has(label.name.toLowerCase()),
          onSelect: () => { toggle(label.name); },
        }))}
        footer={(query) => {
          const name = query.trim();
          if (name === "" || name.length > 64 || directory.labels.some((label) => label.name.toLowerCase() === name.toLowerCase())) return null;
          return (
            <button type="button" class="ui-command-create" onClick={() => void create(name)}>
              <Icon name="plus" size={14} /> Create label “{name}”
            </button>
          );
        }}
      />
    </Popover>
  );
}
