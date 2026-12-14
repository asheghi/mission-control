import type { ComposeTemplate } from "../domain/compose-template/types";
import type { WorkItemType } from "../domain/types";
import type { WorkTreeNode } from "../domain/work-tree/types";
import type { COMPOSE_AGENT_IDS } from "./COMPOSE_AGENT_IDS";

export type ComposeAgentId = (typeof COMPOSE_AGENT_IDS)[number];

/** One model an agent CLI offers, with the reasoning levels it accepts. */
export interface ComposeModel {
  readonly id: string;
  readonly label: string;
  /** Empty when the CLI exposes no reasoning setting for this model. */
  readonly efforts: readonly string[];
  /** The CLI's own default level, when it reports one. */
  readonly defaultEffort: string | null;
}

export interface ComposeAgent {
  readonly id: ComposeAgentId;
  readonly label: string;
  readonly available: boolean;
  readonly models: readonly ComposeModel[];
  /** Why the agent cannot be used, shown in the picker. */
  readonly problem: string | null;
}

export interface ProcessResult {
  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
  readonly aborted: boolean;
}

export interface ProcessOptions {
  readonly cwd: string;
  readonly stdin?: string;
  /** Added to the server's own environment for this run. */
  readonly env?: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
}

/** Spawns one command (argv, never a shell). Injected so tests can fake it. */
export type ProcessRunner = (argv: readonly string[], options: ProcessOptions) => Promise<ProcessResult>;

/** Finds an executable on PATH, or null. Injected so tests can fake it. */
export type BinaryResolver = (name: string) => string | null;

/** What the board tells the agent about itself so the draft fits in. */
export interface ComposeContext {
  readonly labels: readonly string[];
  readonly parent: { readonly id: number; readonly title: string; readonly type: WorkItemType } | null;
  /** The board's editable instructions and body format. */
  readonly template: ComposeTemplate;
}

export interface ComposeRequest {
  readonly agent: ComposeAgentId;
  readonly model: string;
  readonly effort: string | null;
  readonly prompt: string;
  readonly parentId: number | null;
}

/** A proposal only: nothing is written until the reviewed tree is posted back. */
export interface ComposeDraft {
  readonly items: readonly WorkTreeNode[];
  readonly notes: string;
  readonly agent: ComposeAgentId;
  readonly model: string;
  readonly effort: string | null;
  readonly parentId: number | null;
  readonly durationMs: number;
}

/** How to run one agent CLI and where its answer will appear. */
export interface AgentInvocation {
  readonly argv: readonly string[];
  readonly stdin?: string;
  readonly env?: Readonly<Record<string, string>>;
  /** Set when the answer is written to a file instead of stdout. */
  readonly outputFile?: string;
}

export interface ComposeServiceOptions {
  readonly runner?: ProcessRunner;
  readonly resolveBinary?: BinaryResolver;
  /** Upper bound for one agent run. */
  readonly timeoutMs?: number;
  /** How long a discovered agent list is reused. */
  readonly discoveryTtlMs?: number;
  /** Agent runs allowed at the same time. */
  readonly maxConcurrent?: number;
}
