import type { MentionCandidate } from "../mentions";
import { parseMentionNames } from "./parseMentionNames";

export function resolveMentions<T>(text: string, candidates: readonly MentionCandidate<T>[]): T[] {
  const byName = new Map(candidates.map((candidate) => [candidate.name.toLowerCase(), candidate.value]));
  return parseMentionNames(text)
    .map((name) => byName.get(name.toLowerCase()))
    .filter((value): value is T => value !== undefined);
}
