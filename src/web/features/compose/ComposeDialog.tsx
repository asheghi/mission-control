// "Compose with AI": a prompt goes to a local agent CLI chosen by the person
// (agent, model, reasoning level); its draft comes back as editable items that
// are created together only after review.
import { useEffect, useRef, useState } from "preact/hooks";
import { composeWorkItems } from "../../api/composeWorkItems";
import { createItemTree } from "../../api/createItemTree";
import { itemCreated } from "../../lib/bus/itemCreated";
import { safeErrorMessage } from "../../shell/safe-error";
import { Dialog } from "../../ui/overlays/Dialog";
import { toast } from "../../ui/toast/toast";
import { composePreferences } from "./composePreferences";
import { ComposeFooter } from "./ComposeFooter";
import { ComposeReviewStep } from "./ComposeReviewStep";
import { ComposeTemplateDialog } from "./ComposeTemplateDialog";
import { ComposePromptStep } from "./ComposePromptStep";
import { countWireNodes } from "./tree/countWireNodes";
import { toReviewNodes } from "./tree/toReviewNodes";
import { toWireNodes } from "./tree/toWireNodes";
import { updateReviewNode } from "./tree/updateReviewNode";
import type { AgentChoice, ComposeDraft, ReviewNode } from "./types";
import { useComposeAgents } from "./useComposeAgents";
import { useComposeRequests } from "./useComposeRequests";

type Phase = "prompt" | "running" | "review";

const PROMPT_HINT = "An AI agent on the server drafts work items from your description.";
const REVIEW_HINT = "Review the draft: edit, deselect, then create. Nothing is saved until you do.";

function announceCreated(count: number, first: number | undefined): void {
  if (first !== undefined) itemCreated.emit(first);
  toast({
    title: `Created ${String(count)} work item${count === 1 ? "" : "s"}`,
    variant: "success",
    ...(first !== undefined ? { action: { label: "Open", onClick: () => { location.hash = `#/item/${String(first)}`; } } } : {}),
  });
}

function dialogTitle(parent: { id: number; title: string | null } | null): string {
  if (parent === null) return "Compose work items with AI";
  return `Compose sub-items of ${parent.title !== null ? `“${parent.title}”` : `#${String(parent.id)}`}`;
}

export function ComposeDialog() {
  const [open, setOpen] = useState(false);
  const [parent, setParent] = useState<{ id: number; title: string | null } | null>(null);
  const [prompt, setPrompt] = useState("");
  const [choice, setChoice] = useState<AgentChoice | null>(null);
  const [phase, setPhase] = useState<Phase>("prompt");
  const [draft, setDraft] = useState<ComposeDraft | null>(null);
  const [nodes, setNodes] = useState<ReviewNode[]>([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const agents = useComposeAgents();
  const { load } = agents;

  useComposeRequests((parentId) => {
    setParent(parentId !== undefined ? { id: parentId, title: null } : null);
    setPhase("prompt");
    setError("");
    setOpen(true);
  }, (id, title) => { setParent({ id, title }); });

  // Agents are listed on first open; the choice defaults to the last one used.
  useEffect(() => {
    if (!open || agents.agents !== null || agents.loading) return;
    void load().then((list) => { setChoice((current) => current ?? composePreferences.resolve(list)); });
  }, [open, agents.agents, agents.loading, load]);

  const changeOpen = (next: boolean): void => {
    if (!next) abortRef.current?.abort();
    setOpen(next);
  };

  const generate = async (): Promise<void> => {
    if (phase === "running") return;
    if (prompt.trim() === "") { setError("Describe the work you want to plan."); promptRef.current?.focus(); return; }
    if (choice === null || choice.model === "") { setError("Pick an agent and a model."); return; }
    composePreferences.save(choice);
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase("running");
    setError("");
    try {
      const response = await composeWorkItems({
        agent: choice.agent,
        model: choice.model,
        effort: choice.effort === "" ? null : choice.effort,
        prompt,
        parentId: parent?.id ?? null,
      }, controller.signal);
      const next = response.data as ComposeDraft;
      setDraft(next);
      setNodes(toReviewNodes(next.items));
      setPhase("review");
    } catch (caught) {
      setPhase("prompt");
      if (!controller.signal.aborted) setError(safeErrorMessage(caught));
    } finally {
      abortRef.current = null;
    }
  };

  const create = async (): Promise<void> => {
    const items = toWireNodes(nodes);
    if (items.length === 0) { setError("Select at least one item to create."); return; }
    setCreating(true);
    setError("");
    try {
      const response = await createItemTree({ parentId: parent?.id ?? null, items });
      const result = response.data as { rootIds: number[]; items: { id: number }[] };
      announceCreated(result.items.length, result.rootIds[0]);
      setPrompt("");
      setOpen(false);
    } catch (caught) {
      setError(safeErrorMessage(caught));
    } finally {
      setCreating(false);
    }
  };

  const selected = countWireNodes(toWireNodes(nodes));
  return (
    <>
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      size="xl"
      class="compose-dialog"
      initialFocus="#compose-prompt"
      title={dialogTitle(parent)}
      description={phase === "review" ? REVIEW_HINT : PROMPT_HINT}
      footer={
        <ComposeFooter
          phase={phase}
          selected={selected}
          creating={creating}
          canDraft={choice !== null}
          onBack={() => { setPhase("prompt"); setError(""); }}
          onDraft={() => { void generate(); }}
          onCancel={() => { abortRef.current?.abort(); }}
          onClose={() => { changeOpen(false); }}
          onCreate={() => { void create(); }}
        />
      }
    >
      {phase === "review" && draft !== null ? (
        <ComposeReviewStep draft={draft} nodes={nodes} underParent={parent !== null} onPatch={(key, patch) => { setNodes((current) => updateReviewNode(current, key, patch)); }} />
      ) : (
        <ComposePromptStep
          prompt={prompt}
          onPrompt={setPrompt}
          agents={agents}
          choice={choice}
          onChoice={setChoice}
          running={phase === "running"}
          promptRef={promptRef}
          onSubmit={() => { void generate(); }}
          onEditTemplate={() => { setTemplateOpen(true); }}
        />
      )}
      {error !== "" ? <p class="form-error" role="alert">{error}</p> : null}
    </Dialog>
    <ComposeTemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} />
    </>
  );
}
