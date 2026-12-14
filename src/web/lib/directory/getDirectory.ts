import { directoryStore } from "./directoryStore";
import type { Directory } from "./directoryTypes";

export function getDirectory(): Directory {
  return directoryStore.snapshot;
}
