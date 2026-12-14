import type { Priority } from "../../../domain/types";

export const PRIORITY_LABELS: Readonly<Record<Priority, string>> = { 0: "Urgent", 1: "High", 2: "Medium", 3: "Low" };
