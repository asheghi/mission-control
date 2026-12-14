import type { MutationMark } from "../reconciliation";

export function sameMutation(left: MutationMark, right: MutationMark): boolean {
  return left.kind === right.kind && left.generation === right.generation;
}
