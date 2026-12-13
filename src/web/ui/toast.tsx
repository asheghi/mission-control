// Sonner-style toasts: a tiny module store plus one <Toaster/> in the shell.
import { useEffect, useState } from "preact/hooks";
import { Icon } from "./icons";
import { Button, cn } from "./primitives";

export type ToastVariant = "default" | "success" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Optional single action, e.g. "Undo" or "Open". */
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}

interface ToastEntry extends ToastInput {
  readonly id: number;
}

const DEFAULT_DURATION_MS = 4000;
const MAX_VISIBLE = 4;
let nextId = 1;
let entries: ToastEntry[] = [];
const listeners = new Set<(entries: ToastEntry[]) => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit(): void {
  for (const listener of listeners) listener(entries);
}

export function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) clearTimeout(timer);
  timers.delete(id);
  entries = entries.filter((entry) => entry.id !== id);
  emit();
}

export function toast(input: ToastInput | string): number {
  const value: ToastInput = typeof input === "string" ? { title: input } : input;
  const id = nextId++;
  entries = [...entries, { ...value, id }].slice(-MAX_VISIBLE);
  timers.set(id, setTimeout(() => dismissToast(id), value.durationMs ?? DEFAULT_DURATION_MS));
  emit();
  return id;
}

toast.success = (title: string, description?: string) => toast({ title, variant: "success", ...(description !== undefined ? { description } : {}) });
toast.error = (title: string, description?: string) => toast({ title, variant: "error", durationMs: 6000, ...(description !== undefined ? { description } : {}) });

export function Toaster() {
  const [visible, setVisible] = useState<ToastEntry[]>(entries);
  useEffect(() => {
    listeners.add(setVisible);
    return () => { listeners.delete(setVisible); };
  }, []);
  return (
    <section class="ui-toaster" aria-label="Notifications" aria-live="polite">
      {visible.map((entry) => (
        <div key={entry.id} class={cn("ui-toast", `ui-toast-${entry.variant ?? "default"}`)} role={entry.variant === "error" ? "alert" : "status"}>
          {entry.variant === "success" ? <Icon name="check" size={16} class="ui-toast-icon" /> : null}
          {entry.variant === "error" ? <Icon name="alert" size={16} class="ui-toast-icon" /> : null}
          <div class="ui-toast-text">
            <p class="ui-toast-title">{entry.title}</p>
            {entry.description !== undefined ? <p class="ui-toast-description">{entry.description}</p> : null}
          </div>
          {entry.action !== undefined ? (
            <Button size="sm" variant="outline" onClick={() => { entry.action?.onClick(); dismissToast(entry.id); }}>{entry.action.label}</Button>
          ) : null}
          <button type="button" class="ui-toast-close" aria-label="Dismiss" onClick={() => dismissToast(entry.id)}>
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </section>
  );
}
