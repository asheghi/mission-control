// The development seed dataset.
//
// This is data, not logic: a fixed, hand-written board that exercises every
// shape the product has to render. It is deliberately deterministic — no
// randomness, no dates, no environment reads — so a seeded board is identical
// on every machine, a screenshot taken today matches one taken next week, and a
// test can assert on a specific item by key.
//
// The dataset is about *this* product on purpose: a developer running
// `workboard seed` should recognise the board they are working on, and the
// seeded content doubles as a fixture for the web UI's markdown, mention,
// hierarchy, relationship, and long-title rendering.
//
// Invariants the seeder relies on (it goes through WorkboardService, so they are
// enforced rather than assumed):
//   * a `task` always has a parent, so every task below is nested;
//   * any type may parent any other type, so stories and bugs are nested too;
//   * labels must exist before an item can use them;
//   * participants are addressed by name, and every name is in SEED_PARTICIPANTS.
import type { ItemRelationshipName, Priority, WorkItemType, WorkStatus } from "../domain/types";

export interface SeedComment {
  /** Participant name; must exist in SEED_PARTICIPANTS. */
  readonly author: string;
  readonly body: string;
}

export interface SeedItem {
  /** Stable handle used by relationships; never shown to a user. */
  readonly key: string;
  readonly title: string;
  readonly body?: string;
  /** Defaults to `task` for a nested item and `user_story` at the top level. */
  readonly type?: WorkItemType;
  readonly status?: WorkStatus;
  readonly priority?: Priority;
  /** Participant name; omit for an unassigned item. */
  readonly assignee?: string;
  /** Participant credited with creating the item; defaults to the first human. */
  readonly creator?: string;
  readonly labels?: readonly string[];
  readonly comments?: readonly SeedComment[];
  readonly children?: readonly SeedItem[];
}

export interface SeedRelationship {
  /** `from` sees `to` as `name` (a non-hierarchical link). */
  readonly from: string;
  readonly name: Extract<ItemRelationshipName, "related" | "predecessor" | "successor" | "duplicate" | "duplicate_of">;
  readonly to: string;
}

export interface SeedParticipant {
  readonly name: string;
  readonly kind: "human" | "agent";
  readonly avatarColor: string;
}

export interface SeedLabel {
  readonly name: string;
  readonly color: string;
}

export interface SeedDataset {
  readonly participants: readonly SeedParticipant[];
  readonly labels: readonly SeedLabel[];
  readonly items: readonly SeedItem[];
  readonly relationships: readonly SeedRelationship[];
}

