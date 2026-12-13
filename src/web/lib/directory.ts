// Board-wide reference data every view needs: who "I" am, the participants
// (assignees, mentions) and the labels. Loaded once per sign-in and refreshed
// by the shell when a participant or label event arrives, so pickers in every
// view read the same snapshot instead of each fetching its own copy.
import { useEffect, useState } from "preact/hooks";
import * as api from "../api.js";
import type { LabelSummary, Participant } from "./types";

export interface Directory {
  readonly me: Participant | null;
  readonly participants: readonly Participant[];
  readonly labels: readonly LabelSummary[];
  readonly loaded: boolean;
}

const EMPTY: Directory = { me: null, participants: [], labels: [], loaded: false };
let snapshot: Directory = EMPTY;
let inflight: Promise<void> | null = null;
const listeners = new Set<(value: Directory) => void>();

function publish(next: Directory): void {
  snapshot = next;
  for (const listener of listeners) listener(snapshot);
}

export function resetDirectory(): void {
  inflight = null;
  publish(EMPTY);
}

export function refreshDirectory(): Promise<void> {
  const request = Promise.all([api.getMe(), api.listParticipants(), api.listLabels()]).then(
    ([me, participants, labels]) => {
      if (inflight !== request) return;
      publish({
        me: me.data as Participant,
        participants: participants.data as Participant[],
        labels: labels.data as LabelSummary[],
        loaded: true,
      });
    },
    () => {
      // A failed refresh keeps the last good snapshot; the view that needed it
      // surfaces its own error, and the next event retries.
    },
  );
  inflight = request;
  return request;
}

export async function refreshLabels(): Promise<void> {
  const labels = await api.listLabels();
  publish({ ...snapshot, labels: labels.data as LabelSummary[] });
}

export function getDirectory(): Directory {
  return snapshot;
}

export function useDirectory(): Directory {
  const [value, setValue] = useState(snapshot);
  useEffect(() => {
    listeners.add(setValue);
    setValue(snapshot);
    if (!snapshot.loaded && inflight === null) void refreshDirectory();
    return () => { listeners.delete(setValue); };
  }, []);
  return value;
}

/** A pleasant, deterministic colour for a new label. */
const LABEL_PALETTE = ["#6366F1", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#EC4899", "#8B5CF6", "#14B8A6", "#F97316", "#64748B"];
export function suggestLabelColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return LABEL_PALETTE[hash % LABEL_PALETTE.length] ?? "#6366F1";
}
