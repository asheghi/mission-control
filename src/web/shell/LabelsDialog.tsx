// Label management: create, rename, recolour, delete. Usage counts come from
// the insights read so the user sees what a delete would touch.
import { createLabel } from "../api/createLabel";
import { deleteLabel } from "../api/deleteLabel";
import { getInsights } from "../api/getInsights";
import { updateLabel } from "../api/updateLabel";
import { useEffect, useState } from "preact/hooks";
import { refreshLabels } from "../lib/directory/refreshLabels";
import { suggestLabelColor } from "../lib/directory/suggestLabelColor";
import { useDirectory } from "../lib/directory/useDirectory";
import { Button } from "../ui/primitives/Button";
import { Dialog } from "../ui/overlays/Dialog";
import { EmptyState } from "../ui/primitives/EmptyState";
import { Icon } from "../ui/icons/Icon";
import { Input } from "../ui/primitives/Input";
import { toast } from "../ui/toast/toast";
import { useConfirm } from "../ui/overlays/useConfirm";
import { safeErrorMessage } from "./safe-error";

export function LabelsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const directory = useDirectory();
  const [usage, setUsage] = useState<ReadonlyMap<number, number>>(new Map());
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [confirm, confirmElement] = useConfirm();

  useEffect(() => {
    if (!open) return;
    void refreshLabels();
    getInsights().then(
      (response) => {
        const { byLabel } = response.data as { byLabel: { label: { id: number }; open: number }[] };
        setUsage(new Map(byLabel.map((row) => [row.label.id, row.open])));
      },
      () => undefined,
    );
  }, [open]);

  const run = async (work: () => Promise<unknown>, success: string): Promise<boolean> => {
    try {
      await work();
      await refreshLabels();
      toast.success(success);
      return true;
    } catch (caught) {
      toast.error("Label change failed", safeErrorMessage(caught));
      return false;
    }
  };

  const create = async (event: Event): Promise<void> => {
    event.preventDefault();
    const name = newName.trim();
    if (name === "") return;
    if (await run(() => createLabel({ name, color: suggestLabelColor(name) }), `Label “${name}” created`)) setNewName("");
  };

  const deleteWithConfirm = async (label: { id: number; name: string }): Promise<void> => {
    const ok = await confirm({
      title: `Delete label “${label.name}”?`,
      description: "It will be removed from every item. Each item records the removal in its history.",
      confirmLabel: "Delete label",
      destructive: true,
    });
    if (ok) await run(() => deleteLabel(label.id), `Label “${label.name}” deleted`);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} title="Labels" description="Labels group work across the backlog. Changes apply to every item that carries the label." size="md">
        <form class="labels-create" onSubmit={(event) => void create(event)}>
          <Input placeholder="New label name" aria-label="New label name" maxLength={64} value={newName} onInput={(event) => setNewName(event.currentTarget.value)} />
          <Button type="submit" icon="plus" disabled={newName.trim() === ""}>Add</Button>
        </form>
        {directory.labels.length === 0 ? (
          <EmptyState icon="tag" title="No labels yet" description="Create one above, or from any item's label picker." />
        ) : (
          <ul class="labels-list">
            {directory.labels.map((label) => (
              <li key={label.id} class="labels-row">
                <label class="labels-swatch" title="Change colour">
                  <span class="label-dot" style={`background:${label.color}`} />
                  <input
                    type="color"
                    class="sr-only"
                    value={label.color}
                    aria-label={`Colour for ${label.name}`}
                    onChange={(event) => void run(() => updateLabel(label.id, { color: event.currentTarget.value.toUpperCase() }), "Colour updated")}
                  />
                </label>
                {editing?.id === label.id ? (
                  <form
                    class="labels-rename"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const name = editing.name.trim();
                      if (name === "" || name === label.name) { setEditing(null); return; }
                      void run(() => updateLabel(label.id, { name }), "Label renamed").then((ok) => { if (ok) setEditing(null); });
                    }}
                  >
                    <Input autoFocus value={editing.name} maxLength={64} aria-label="Label name" onInput={(event) => setEditing({ id: label.id, name: event.currentTarget.value })} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setEditing(null); } }} />
                    <Button type="submit" size="sm">Save</Button>
                  </form>
                ) : (
                  <>
                    <span class="labels-name">{label.name}</span>
                    <span class="labels-usage">{usage.get(label.id) ?? 0} open</span>
                    <Button variant="ghost" size="icon-sm" aria-label={`Rename ${label.name}`} onClick={() => setEditing({ id: label.id, name: label.name })}><Icon name="pencil" size={14} /></Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      class="labels-delete"
                      aria-label={`Delete ${label.name}`}
                      onClick={() => void deleteWithConfirm(label)}
                    >
                      <Icon name="trash" size={14} />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Dialog>
      {confirmElement}
    </>
  );
}
