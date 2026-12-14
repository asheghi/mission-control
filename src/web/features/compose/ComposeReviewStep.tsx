import { ReviewTree } from "./ReviewTree";
import type { ComposeDraft, ReviewNode } from "./types";

interface ComposeReviewStepProps {
  draft: ComposeDraft;
  nodes: readonly ReviewNode[];
  underParent: boolean;
  onPatch: (key: string, patch: Partial<Omit<ReviewNode, "key" | "children">>) => void;
}

export function ComposeReviewStep({ draft, nodes, underParent, onPatch }: ComposeReviewStepProps) {
  const seconds = Math.max(1, Math.round(draft.durationMs / 1000));
  return (
    <div class="compose-review-step">
      <p class="compose-meta">Drafted by {draft.model} in {String(seconds)}s</p>
      {draft.notes !== "" ? <p class="compose-notes"><strong>Agent notes:</strong> {draft.notes}</p> : null}
      <ReviewTree nodes={nodes} underParent={underParent} onPatch={onPatch} />
    </div>
  );
}
