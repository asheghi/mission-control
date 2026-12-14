import type { LabelSummary, Participant } from "../types";

export interface Directory {
  readonly me: Participant | null;
  readonly participants: readonly Participant[];
  readonly labels: readonly LabelSummary[];
  readonly loaded: boolean;
}
