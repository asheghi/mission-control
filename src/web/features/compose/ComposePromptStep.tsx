import type { Ref } from "preact";
import { Button } from "../../ui/primitives/Button";
import { Spinner } from "../../ui/primitives/Spinner";
import { Textarea } from "../../ui/primitives/Textarea";
import { AgentPicker } from "./AgentPicker";
import type { AgentChoice } from "./types";
import type { ComposeAgentsState } from "./useComposeAgents";

interface ComposePromptStepProps {
  prompt: string;
  onPrompt: (prompt: string) => void;
  agents: ComposeAgentsState;
  choice: AgentChoice | null;
  onChoice: (choice: AgentChoice) => void;
  running: boolean;
  promptRef: Ref<HTMLTextAreaElement>;
  onSubmit: () => void;
  onEditTemplate: () => void;
}

function AgentStatus({ agents }: { agents: ComposeAgentsState }) {
  if (agents.loading && agents.agents === null) return <p class="compose-status"><Spinner size={14} /> Looking for AI agents on the server…</p>;
  if (agents.error !== "") return <p class="form-error" role="alert">{agents.error}</p>;
  if (!agents.enabled) return <p class="compose-status">Composing with AI agents is turned off on this server.</p>;
  const missing = (agents.agents ?? []).filter((agent) => !agent.available);
  if (agents.agents !== null && missing.length === agents.agents.length) {
    return <p class="compose-status">No AI agent CLI was found on the server. Install Claude Code, Codex, or OpenCode and rescan.</p>;
  }
  return null;
}

export function ComposePromptStep({ prompt, onPrompt, agents, choice, onChoice, running, promptRef, onSubmit, onEditTemplate }: ComposePromptStepProps) {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onSubmit();
    }
  };
  return (
    <div class="compose-prompt-step">
      <Textarea
        elementRef={promptRef}
        id="compose-prompt"
        class="compose-prompt"
        rows={7}
        maxLength={8000}
        placeholder="Describe the work: a feature, a bug report, meeting notes, a spec… The agent drafts one or more work items for you to review."
        aria-label="What should the agent plan?"
        value={prompt}
        disabled={running}
        onInput={(event) => { onPrompt(event.currentTarget.value); }}
        onKeyDown={onKeyDown}
      />
      <div class="compose-agent-row">
        {choice !== null && agents.agents !== null ? (
          <AgentPicker agents={agents.agents} choice={choice} disabled={running} onChange={onChoice} />
        ) : <span />}
        <Button variant="ghost" size="sm" loading={agents.loading} disabled={running} onClick={() => { void agents.load(true); }}>
          Rescan
        </Button>
      </div>
      <AgentStatus agents={agents} />
      <p class="compose-template-link">
        <button type="button" class="ui-link" disabled={running} onClick={onEditTemplate}>Edit prompt template</button>
        <span> — how the agent plans and formats work items</span>
      </p>
      {running ? <p class="compose-status" role="status"><Spinner size={14} /> The agent is drafting work items. This can take a minute…</p> : null}
    </div>
  );
}
