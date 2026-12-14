// Development seed: the dataset is internally consistent data.
import { describe, expect, test } from "bun:test";
import { WORK_ITEM_TYPES } from "../../../src/domain/types/WORK_ITEM_TYPES";
import { WORK_STATUSES } from "../../../src/domain/types/WORK_STATUSES";
import { SEED_ITEMS } from "../../../src/dev/seed-data/SEED_ITEMS";
import { SEED_LABELS } from "../../../src/dev/seed-data/SEED_LABELS";
import { SEED_PARTICIPANTS } from "../../../src/dev/seed-data/SEED_PARTICIPANTS";
import { SEED_RELATIONSHIPS } from "../../../src/dev/seed-data/SEED_RELATIONSHIPS";
import type { SeedItem } from "../../../src/dev/seed-data";
import { datasetKeys } from "../../helpers/seed/datasetKeys";
import { datasetCount } from "../../helpers/seed/datasetCount";

describe("seed dataset", () => {
  test("every key is unique, and every relationship target exists", () => {
    const keys = datasetKeys().map((entry) => entry.key);
    expect(new Set(keys).size, "duplicate seed key").toBe(keys.length);

    const participantNames = new Set(SEED_PARTICIPANTS.map((participant) => participant.name));
    const labelNames = new Set(SEED_LABELS.map((label) => label.name));
    for (const relationship of SEED_RELATIONSHIPS) {
      expect(keys, `relationship source ${relationship.from}`).toContain(relationship.from);
      expect(keys, `relationship target ${relationship.to}`).toContain(relationship.to);
      expect(relationship.from, "a relationship cannot link an item to itself").not.toBe(relationship.to);
    }

    const walk = (items: readonly SeedItem[]): void => {
      for (const item of items) {
        if (item.assignee !== undefined) {
          expect(participantNames, `assignee of ${item.key}`).toContain(item.assignee);
        }
        if (item.creator !== undefined) {
          expect(participantNames, `creator of ${item.key}`).toContain(item.creator);
        }
        for (const label of item.labels ?? []) {
          expect(labelNames, `label of ${item.key}`).toContain(label);
        }
        for (const comment of item.comments ?? []) {
          expect(participantNames, `comment author on ${item.key}`).toContain(comment.author);
        }
        if (item.status !== undefined) {
          expect(WORK_STATUSES, `status of ${item.key}`).toContain(item.status);
        }
        if (item.type !== undefined) {
          expect(WORK_ITEM_TYPES, `type of ${item.key}`).toContain(item.type);
        }
        walk(item.children ?? []);
      }
    };
    walk(SEED_ITEMS);
  });

  test("is large enough to exercise pagination and every status and type", () => {
    // The list view pages at 25 and the board has four columns, so a dataset
    // that fits on one page would leave both untested by a seeded board.
    expect(datasetCount()).toBeGreaterThan(50);

    const statuses = new Set<string>();
    const types = new Set<string>();
    const walk = (items: readonly SeedItem[]): void => {
      for (const item of items) {
        statuses.add(item.status ?? "todo");
        types.add(item.type ?? (datasetKeys().find((entry) => entry.key === item.key)?.parent === null ? "user_story" : "task"));
        walk(item.children ?? []);
      }
    };
    walk(SEED_ITEMS);
    // Every status and every type must be visible somewhere on a seeded board.
    for (const status of WORK_STATUSES) expect([...statuses], `status ${status}`).toContain(status);
    for (const type of WORK_ITEM_TYPES) expect([...types], `type ${type}`).toContain(type);
  });

  test("hands out distinct avatar colours and valid label colours", () => {
    const colors = new Set(SEED_PARTICIPANTS.map((participant) => participant.avatarColor));
    expect(colors.size, "two seeded participants share an avatar colour").toBe(SEED_PARTICIPANTS.length);
    for (const participant of SEED_PARTICIPANTS) {
      expect(participant.avatarColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    for (const label of [...SEED_LABELS]) {
      expect(label.color, label.name).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    // Both agents and humans take part: a board of one kind cannot show the
    // agent badge, the mention list, or the assignee filter working.
    expect(SEED_PARTICIPANTS.filter((participant) => participant.kind === "human").length).toBeGreaterThan(0);
    expect(SEED_PARTICIPANTS.filter((participant) => participant.kind === "agent").length).toBeGreaterThan(0);
  });
});
