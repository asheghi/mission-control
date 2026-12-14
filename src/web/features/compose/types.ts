import type { Priority, WorkItemType } from "../../../domain/types";

export interface ComposeModel {
  readonly id: string;
  readonly label: string;
  readonly efforts: readonly string[];
  readonly defaultEffort: string | null;
}

export interface ComposeAgent {
  readonly id: string;
  readonly label: string;
  readonly available: boolean;
  readonly models: readonly ComposeModel[];
  readonly problem: string | null;
}

/** The agent, model, and reasoning level picked in the dialog. */
export interface AgentChoice {
  readonly agent: string;
  readonly model: string;
  /** "" means the CLI's own default. */
  readonly effort: string;
}

/** One proposed item as the person reviews it. `key` is local to the dialog. */
export interface ReviewNode {
  readonly key: string;
  readonly included: boolean;
  readonly title: string;
  readonly body: string;
  readonly type: WorkItemType;
  readonly priority: Priority;
  readonly estimate: number | null;
  readonly labels: readonly string[];
  readonly children: readonly ReviewNode[];
}

/** The server's wire shape for a draft item (and for the tree it creates). */
export interface WireNode {
  readonly title: string;
  readonly body: string;
  readonly type: WorkItemType;
  readonly priority: Priority;
  readonly estimate: number | null;
  readonly labels: readonly string[];
  readonly children: readonly WireNode[];
}

export interface ComposeDraft {
  readonly items: readonly WireNode[];
  readonly notes: string;
  readonly model: string;
  readonly durationMs: number;
}

/** The board-wide compose prompt template (GET /api/compose/template). */
export interface ComposeTemplate {
  readonly instructions: string;
  readonly bodyFormat: string;
  readonly defaults: { readonly instructions: string; readonly bodyFormat: string };
  readonly customized: { readonly instructions: boolean; readonly bodyFormat: boolean };
  readonly updatedAt: string | null;
  readonly updatedBy: { readonly id: number; readonly name: string } | null;
}
