import { Avatar } from "../../../ui/primitives/Avatar";
import { cn } from "../../../ui/primitives/cn";
import { useDirectory } from "../../../lib/directory/useDirectory";
import type { DetailParticipant, DetailState } from "../types";

interface MentionListProps {
  readonly detail: DetailState;
  readonly listId: string;
  readonly onChoose: (participant: DetailParticipant) => void;
}

/** The @-mention suggestions under the comment box. */
export function MentionList({ detail, listId, onChoose }: MentionListProps) {
  const directory = useDirectory();
  const avatarColor = (participant: DetailParticipant): string | undefined =>
    directory.participants.find((candidate) => candidate.id === participant.id)?.avatarColor;
  return (
    <div id={listId} class="mention-list dv-mentions" role="listbox" aria-label="Mention suggestions" hidden={detail.mention === null}>
      {detail.mention?.options.map((participant, index) => {
        const color = avatarColor(participant);
        return (
          <div id={`${listId}-${participant.id}`} class={cn("mention-option", index === detail.mention?.activeIndex && "highlighted")}
            role="option" aria-selected={index === detail.mention?.activeIndex}
            key={participant.id} onMouseDown={(event) => { event.preventDefault(); onChoose(participant); }} onClick={() => onChoose(participant)}>
            <Avatar name={participant.name} kind={participant.kind} size="xs" {...(color !== undefined ? { color } : {})} />
            <span class="dv-mention-name">@{participant.name}</span>
            {participant.kind === "agent" ? <span class="dv-hint">agent</span> : null}
          </div>
        );
      })}
    </div>
  );
}
