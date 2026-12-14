export type ToastVariant = "default" | "success" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Optional single action, e.g. "Undo" or "Open". */
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}

export interface ToastEntry extends ToastInput {
  readonly id: number;
}
