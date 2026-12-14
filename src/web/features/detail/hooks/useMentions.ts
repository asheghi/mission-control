import { useCallback, useState } from "preact/hooks";
import { insertMention } from "../helpers/insertMention";
import { mentionTrigger } from "../helpers/mentionTrigger";
import type { DetailParticipant, MentionState } from "../types";
import type { DetailRefs } from "./context";

/** The comment draft and its @-mention autocomplete. */
export function useMentions(refs: DetailRefs) {
  const { participantsRef } = refs;
  const [commentDraft, setCommentDraftState] = useState("");
  const [mention, setMention] = useState<MentionState | null>(null);

  const setCommentDraft = useCallback((value: string, caret: number): void => {
    setCommentDraftState(value);
    const trigger = mentionTrigger(value, caret);
    if (trigger === null) {
      setMention(null);
      return;
    }
    const query = trigger.query.toLowerCase();
    const options = participantsRef.current
      .filter((participant) => participant.name.toLowerCase().startsWith(query)).slice(0, 6);
    setMention(options.length === 0 ? null : { trigger, options, activeIndex: 0 });
  }, [participantsRef]);

  /**
   * Insert the chosen mention exactly once. The option element handles both
   * mousedown and click, so the mention is only applied when the trigger is
   * still present in the current draft — a second call finds no trigger and is
   * a no-op instead of inserting a duplicate.
   */
  const chooseMention = useCallback((participant: DetailParticipant): { value: string; caret: number } | null => {
    const current = mention;
    if (current === null) return null;
    const existing = mentionTrigger(commentDraft, current.trigger.start + current.trigger.query.length + 1);
    if (existing === null || existing.start !== current.trigger.start) {
      setMention(null);
      return null;
    }
    const result = insertMention(
      commentDraft,
      current.trigger.start + current.trigger.query.length + 1,
      current.trigger,
      participant.name,
    );
    setCommentDraftState(result.value);
    setMention(null);
    return result;
  }, [commentDraft, mention]);

  const moveMention = useCallback((delta: number): void => {
    setMention((current) => current === null ? null : {
      ...current,
      activeIndex: (current.activeIndex + delta + current.options.length) % current.options.length,
    });
  }, []);

  const closeMention = useCallback((): void => setMention(null), []);

  return { commentDraft, mention, setCommentDraft, setCommentDraftState, setMention, chooseMention, moveMention, closeMention };
}
