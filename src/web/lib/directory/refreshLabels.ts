import { directoryStore } from "./directoryStore";
import { listLabels } from "../../api/listLabels";
import type { LabelSummary } from "../types";

export async function refreshLabels(): Promise<void> {
  const labels = await listLabels();
  directoryStore.publish({ ...directoryStore.snapshot, labels: labels.data as LabelSummary[] });
}
