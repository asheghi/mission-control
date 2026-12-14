import type { ComposeModel } from "../types";

// Claude Code has no model-listing command; its aliases always point at the
// latest model of each family, so they are the stable choices to offer.
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export const CLAUDE_MODELS: readonly ComposeModel[] = [
  { id: "fable", label: "Fable (latest)", efforts: EFFORTS, defaultEffort: null },
  { id: "opus", label: "Opus (latest)", efforts: EFFORTS, defaultEffort: null },
  { id: "sonnet", label: "Sonnet (latest)", efforts: EFFORTS, defaultEffort: null },
  { id: "haiku", label: "Haiku (latest)", efforts: EFFORTS, defaultEffort: null },
];
