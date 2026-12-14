import type { Directory } from "../../../lib/directory/directoryTypes";

export function labelColor(directory: Directory, id: number): string {
  return directory.labels.find((label) => label.id === id)?.color ?? "var(--muted-foreground)";
}
