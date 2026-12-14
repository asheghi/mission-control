import type { Directory } from "../../../lib/directory/directoryTypes";
import type { LabelSummary } from "../../../lib/types";
import { Command } from "../../../ui/overlays/Command";
import type { CommandItem } from "../../../ui/overlays/Command";
import type { ListState, TableItem } from "../types";

export function BulkLabelsContent({ close, list, selectedItems, directory }: { close: () => void; list: ListState; selectedItems: readonly TableItem[]; directory: Directory }) {
  const countFor = (label: LabelSummary): number => selectedItems.filter((item) => item.labels.some((entry) => entry.id === label.id)).length;
  return (
    <Command
      placeholder="Add or remove label…"
      emptyText="No labels match."
      items={directory.labels.map((label): CommandItem => {
        const count = countFor(label);
        const all = count === selectedItems.length && count > 0;
        return {
          id: `l${label.id}`,
          label: label.name,
          icon: <span class="label-dot" style={`background:${label.color}`} />,
          hint: all ? "Remove" : count > 0 ? `${count}/${selectedItems.length} · Add` : "Add",
          selected: all,
          onSelect: () => {
            close();
            list.bulkApply(all ? { removeLabels: [label.name] } : { addLabels: [label.name] }, `${all ? "Removed" : "Added"} label “${label.name}”`);
          },
        };
      })}
    />
  );
}
