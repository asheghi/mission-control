// Development seed.
//
// Fills an empty board with a fixed, realistic dataset so a developer — or a
// browser test — has something to look at on the first run instead of an empty
// state that hides half the UI. The dataset itself lives in `seed-data.ts`.
//
// Design decisions worth knowing before changing this file:
//
//   * It writes through `WorkboardService`, not through repositories. Every
//     invariant the product promises (a task has a parent, a label exists before
//     an item uses it, a status change stamps `closed_at`, history is recorded)
//     is enforced in that layer, so a seeded board is valid by construction
//     rather than by a second, drifting copy of the rules.
//
//   * It is deterministic. No clock, no randomness, no environment reads — the
//     only nondeterminism is the `created_at` the service stamps itself. Two
//     seeded boards hold the same items, in the same order, with the same keys.
//
//   * It refuses to touch a board that already has work unless `reset` is
//     passed. A mistaken `--dir` pointing at a real board must not silently
//     append demo items to it, and `--reset` makes that destructive intent
//     explicit.
//
//   * `--reset` clears the work-item graph only: items, comments, mentions,
//     labels on items, history, and links. Participants, labels, and API tokens
//     survive, so a reset does not sign everyone out of the development board.

import type { SeedDataset } from "./seed-data";

export interface SeedOptions {
  /** Delete the existing work-item graph first. Required for a non-empty board. */
  readonly reset?: boolean;
  /** Overrides the dataset. Used by tests to build a small board. */
  readonly dataset?: SeedDataset;
}

export interface SeedSummary {
  /** True when the existing work items were deleted first. */
  readonly reset: boolean;
  /** Rows created by this run; existing participants and labels are reused. */
  readonly participants: number;
  readonly labels: number;
  readonly items: number;
  readonly comments: number;
  readonly relationships: number;
  /** Work items on the board after seeding. */
  readonly totalItems: number;
  /** Ids by dataset key, so a caller (or a test) can address seeded items. */
  readonly itemIds: Readonly<Record<string, number>>;
}
