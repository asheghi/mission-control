// Board-wide prompt template for "Compose with AI". Saved on the server, so it
// persists and applies to everyone; a field equal to the built-in default is
// stored as a reset, so the board keeps following the default as it improves.
import { useEffect, useState } from "preact/hooks";
import { getComposeTemplate } from "../../api/getComposeTemplate";
import { updateComposeTemplate } from "../../api/updateComposeTemplate";
import { safeErrorMessage } from "../../shell/safe-error";
import { Dialog } from "../../ui/overlays/Dialog";
import { Button } from "../../ui/primitives/Button";
import { Spinner } from "../../ui/primitives/Spinner";
import { toast } from "../../ui/toast/toast";
import { TemplateField } from "./TemplateField";
import type { ComposeTemplate } from "./types";

const FIXED_RULES = "Always added by the server, whatever the template says: the allowed item types, priority and estimate ranges, the 50-item / 3-level limit, the board's labels, where the items go, \"use no tools\", and the JSON answer format.";

export function ComposeTemplateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [template, setTemplate] = useState<ComposeTemplate | null>(null);
  const [instructions, setInstructions] = useState("");
  const [bodyFormat, setBodyFormat] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setTemplate(null);
    setError("");
    getComposeTemplate().then(
      (response) => {
        const loaded = response.data as ComposeTemplate;
        setTemplate(loaded);
        setInstructions(loaded.instructions);
        setBodyFormat(loaded.bodyFormat);
      },
      (caught: unknown) => { setError(safeErrorMessage(caught)); },
    );
  }, [open]);

  const save = async (): Promise<void> => {
    if (template === null) return;
    if (instructions.trim() === "") { setError("Instructions cannot be empty. Reset them to the default instead."); return; }
    setSaving(true);
    setError("");
    try {
      const { defaults } = template;
      await updateComposeTemplate({
        instructions: instructions.trim() === defaults.instructions.trim() ? null : instructions,
        bodyFormat: bodyFormat.trim() === defaults.bodyFormat.trim() ? null : bodyFormat,
      });
      toast({ title: "Compose template saved", description: "New drafts on this board use it.", variant: "success" });
      onOpenChange(false);
    } catch (caught) {
      setError(safeErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const editor = template?.updatedBy?.name;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      class="compose-template-dialog"
      initialFocus="#compose-template-instructions"
      title="Compose prompt template"
      description="Shapes how the AI agent plans work and writes descriptions, for everyone on this board."
      footer={
        <div class="compose-footer">
          <span class="compose-meta">{editor !== undefined ? `Last changed by ${editor}` : "Using the built-in template"}</span>
          <span class="compose-footer-spacer" />
          <Button variant="outline" disabled={saving} onClick={() => { onOpenChange(false); }}>Cancel</Button>
          <Button loading={saving} disabled={template === null} onClick={() => { void save(); }}>Save template</Button>
        </div>
      }
    >
      {template === null && error === "" ? <p class="compose-status"><Spinner size={14} /> Loading the template…</p> : null}
      {template !== null ? (
        <div class="compose-template-form">
          <TemplateField
            id="compose-template-instructions"
            label="Instructions"
            hint="The agent's role and planning rules: how to pick item types, when to split work, how to title and prioritise."
            value={instructions}
            defaultValue={template.defaults.instructions}
            rows={9}
            maxLength={8000}
            disabled={saving}
            onChange={setInstructions}
          />
          <TemplateField
            id="compose-template-body"
            label="Work item body format"
            hint="A Markdown outline each item's description follows. Leave empty for free-form descriptions."
            value={bodyFormat}
            defaultValue={template.defaults.bodyFormat}
            rows={6}
            maxLength={4000}
            disabled={saving}
            onChange={setBodyFormat}
          />
          <p class="compose-template-hint">{FIXED_RULES}</p>
        </div>
      ) : null}
      {error !== "" ? <p class="form-error" role="alert">{error}</p> : null}
    </Dialog>
  );
}
