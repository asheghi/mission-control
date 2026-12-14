import { NativeSelect } from "../../ui/primitives/NativeSelect";
import type { AgentChoice, ComposeAgent } from "./types";

interface AgentPickerProps {
  agents: readonly ComposeAgent[];
  choice: AgentChoice;
  disabled: boolean;
  onChange: (choice: AgentChoice) => void;
}

/** Agent CLI → model → reasoning level, each list narrowed by the one before. */
export function AgentPicker({ agents, choice, disabled, onChange }: AgentPickerProps) {
  const agent = agents.find((entry) => entry.id === choice.agent);
  const models = agent?.models ?? [];
  const model = models.find((entry) => entry.id === choice.model);
  const efforts = model?.efforts ?? [];

  const pickAgent = (id: string): void => {
    const first = agents.find((entry) => entry.id === id)?.models[0];
    onChange({ agent: id, model: first?.id ?? "", effort: first?.defaultEffort ?? "" });
  };
  const pickModel = (id: string): void => {
    const next = models.find((entry) => entry.id === id);
    const keep = next?.efforts.includes(choice.effort) === true ? choice.effort : (next?.defaultEffort ?? "");
    onChange({ ...choice, model: id, effort: keep });
  };

  return (
    <div class="compose-agent-picker" role="group" aria-label="AI agent">
      <label class="compose-field">
        <span>Agent</span>
        <NativeSelect id="compose-agent" value={choice.agent} disabled={disabled} onChange={(event) => { pickAgent(event.currentTarget.value); }}>
          {agents.map((entry) => (
            <option key={entry.id} value={entry.id} disabled={!entry.available}>
              {entry.label}{entry.available ? "" : " (not installed)"}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label class="compose-field compose-field-model">
        <span>Model</span>
        <NativeSelect id="compose-model" value={choice.model} disabled={disabled || models.length === 0} onChange={(event) => { pickModel(event.currentTarget.value); }}>
          {models.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </NativeSelect>
      </label>
      <label class="compose-field">
        <span>Reasoning</span>
        <NativeSelect id="compose-effort" value={choice.effort} disabled={disabled || efforts.length === 0} onChange={(event) => { onChange({ ...choice, effort: event.currentTarget.value }); }}>
          <option value="">{model?.defaultEffort !== null && model?.defaultEffort !== undefined ? `Default (${model.defaultEffort})` : "Default"}</option>
          {efforts.map((effort) => <option key={effort} value={effort}>{effort}</option>)}
        </NativeSelect>
      </label>
    </div>
  );
}
