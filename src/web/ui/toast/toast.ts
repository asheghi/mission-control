// Sonner-style toasts: a tiny module store plus one <Toaster/> in the shell.
import { toastStore } from "./toastStore";
import type { ToastInput } from "./toastTypes";

export function toast(input: ToastInput | string): number {
  return toastStore.push(typeof input === "string" ? { title: input } : input);
}

toast.success = (title: string, description?: string) => toast({ title, variant: "success", ...(description !== undefined ? { description } : {}) });
toast.error = (title: string, description?: string) => toast({ title, variant: "error", durationMs: 6000, ...(description !== undefined ? { description } : {}) });
