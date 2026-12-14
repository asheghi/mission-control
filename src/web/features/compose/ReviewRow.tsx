import { useState } from "preact/hooks";
import { useDirectory } from "../../lib/directory/useDirectory";
import { Icon } from "../../ui/icons/Icon";
import { Checkbox } from "../../ui/primitives/Checkbox";
import { Input } from "../../ui/primitives/Input";
import { Textarea } from "../../ui/primitives/Textarea";
import { EstimateBadge } from "../../ui/work/EstimateBadge";
import { LabelBadge } from "../../ui/work/LabelBadge";
import { PriorityPicker } from "../../ui/work/PriorityPicker";
import { TypePicker } from "../../ui/work/TypePicker";
import type { ReviewNode } from "./types";

interface ReviewRowProps {
  node: ReviewNode;
  depth: number;
  /** False when an ancestor is deselected: the row is shown but inert. */
  enabled: boolean;
  /** Whether this item will have a parent once created. */
  hasParent: boolean;
  onPatch: (key: string, patch: Partial<Omit<ReviewNode, "key" | "children">>) => void;
}

export function ReviewRow({ node, depth, enabled, hasParent, onPatch }: ReviewRowProps) {
  const [expanded, setExpanded] = useState(false);
  const labels = useDirectory().labels;
  const active = enabled && node.included;
  return (
    <li class={`compose-row${active ? "" : " is-excluded"}`} style={`--compose-depth:${String(depth)}`}>
      <div class="compose-row-main">
        <Checkbox
          checked={node.included}
          disabled={!enabled}
          aria-label={`Include “${node.title}”`}
          onChange={(event) => { onPatch(node.key, { included: event.currentTarget.checked }); }}
        />
        <TypePicker value={node.type} allowTask={hasParent} onChange={(type) => { onPatch(node.key, { type }); }} />
        <Input
          class="compose-row-title"
          aria-label="Title"
          maxLength={256}
          value={node.title}
          disabled={!active}
          onInput={(event) => { onPatch(node.key, { title: event.currentTarget.value }); }}
        />
        <PriorityPicker value={node.priority} onChange={(priority) => { onPatch(node.key, { priority }); }} />
        {node.estimate !== null ? <EstimateBadge estimate={node.estimate} /> : null}
        <button
          type="button"
          class="compose-row-toggle"
          aria-expanded={expanded}
          aria-label={expanded ? "Hide description" : "Show description"}
          onClick={() => { setExpanded(!expanded); }}
        >
          <Icon name={expanded ? "chevronDown" : "chevronRight"} size={14} />
        </button>
      </div>
      {node.labels.length > 0 ? (
        <div class="compose-row-labels">
          {node.labels.map((name) => (
            <LabelBadge
              key={name}
              label={labels.find((label) => label.name === name) ?? { id: -1, name, color: "#94a3b8" }}
              onRemove={() => { onPatch(node.key, { labels: node.labels.filter((entry) => entry !== name) }); }}
            />
          ))}
        </div>
      ) : null}
      {expanded ? (
        <Textarea
          class="compose-row-body"
          aria-label="Description"
          rows={6}
          value={node.body}
          placeholder="No description"
          onInput={(event) => { onPatch(node.key, { body: event.currentTarget.value }); }}
        />
      ) : null}
    </li>
  );
}
