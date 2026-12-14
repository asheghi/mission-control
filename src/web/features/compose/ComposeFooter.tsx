import { Button } from "../../ui/primitives/Button";

interface ComposeFooterProps {
  phase: "prompt" | "running" | "review";
  selected: number;
  creating: boolean;
  canDraft: boolean;
  onBack: () => void;
  onDraft: () => void;
  onCancel: () => void;
  onClose: () => void;
  onCreate: () => void;
}

export function ComposeFooter({ phase, selected, creating, canDraft, onBack, onDraft, onCancel, onClose, onCreate }: ComposeFooterProps) {
  if (phase === "review") {
    return (
      <div class="compose-footer">
        <Button variant="ghost" icon="chevronLeft" disabled={creating} onClick={onBack}>Back</Button>
        <span class="compose-footer-spacer" />
        <Button variant="outline" disabled={creating} onClick={onDraft}>Regenerate</Button>
        <Button loading={creating} disabled={selected === 0} onClick={onCreate}>
          Create {String(selected)} item{selected === 1 ? "" : "s"}
        </Button>
      </div>
    );
  }
  return (
    <div class="compose-footer">
      <span class="compose-footer-spacer" />
      {phase === "running"
        ? <Button variant="outline" onClick={onCancel}>Cancel</Button>
        : <Button variant="outline" onClick={onClose}>Close</Button>}
      <Button icon="sparkles" loading={phase === "running"} disabled={!canDraft} onClick={onDraft}>Draft items</Button>
    </div>
  );
}
