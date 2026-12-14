import { describe, expect, test } from "bun:test";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { createComment } from "../../../src/db/repositories/comments/createComment";
import { listComments } from "../../../src/db/repositories/comments/listComments";
import { appendHistory } from "../../../src/db/repositories/history/appendHistory";
import { listHistory } from "../../../src/db/repositories/history/listHistory";
import { deleteItem } from "../../../src/db/repositories/items/deleteItem";
import { getItemById } from "../../../src/db/repositories/items/getItemById";
import { createLabel } from "../../../src/db/repositories/labels/createLabel";
import { listLabelsForItem } from "../../../src/db/repositories/labels/listLabelsForItem";
import { setItemLabels } from "../../../src/db/repositories/labels/setItemLabels";
import { listMentionsForItem } from "../../../src/db/repositories/mentions/listMentionsForItem";
import { listMentionedParticipantIds } from "../../../src/db/repositories/mentions/listMentionedParticipantIds";
import { replaceCommentMentions } from "../../../src/db/repositories/mentions/replaceCommentMentions";
import { replaceItemMentions } from "../../../src/db/repositories/mentions/replaceItemMentions";
import { createToken } from "../../../src/db/repositories/tokens/createToken";
import { findTokenByDigest } from "../../../src/db/repositories/tokens/findTokenByDigest";
import { withTempDataDir } from "../../helpers/withTempDataDir";
import { makeParticipant } from "../../helpers/db/makeParticipant";
import { makeItem } from "../../helpers/db/makeItem";

describe("comment repository", () => {
  test("create, joined list ordering, pagination", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const item = makeItem(db, human.id);

        const c1 = createComment(db, { itemId: item.id, authorId: human.id, body: "first", createdAt: "2026-01-01T00:00:01.000Z" });
        const c2 = createComment(db, { itemId: item.id, authorId: agent.id, body: "second", createdAt: "2026-01-01T00:00:02.000Z" });
        const c3 = createComment(db, { itemId: item.id, authorId: human.id, body: "third", createdAt: "2026-01-01T00:00:02.000Z" });

        const page1 = listComments(db, item.id, { limit: 2 });
        expect(page1.comments.map((c) => c.id)).toEqual([c1.id, c2.id]);
        expect(page1.comments[0]?.author_name).toBe("alice");
        expect(page1.comments[1]?.author_kind).toBe("agent");
        expect(page1.nextCursor).not.toBeNull();

        const page2 = listComments(db, item.id, { limit: 2, cursor: page1.nextCursor });
        expect(page2.comments.map((c) => c.id)).toEqual([c3.id]);
        expect(page2.nextCursor).toBeNull();
      } finally {
        db.close();
      }
    });
  });
});

describe("mention repository", () => {
  test("replace is idempotent per source and scoped to item vs comment", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const other = makeParticipant(db, "carol");
        const item = makeItem(db, human.id);

        replaceItemMentions(db, item.id, [agent.id, other.id], "2026-01-01T00:00:00.000Z");
        replaceItemMentions(db, item.id, [agent.id, other.id], "2026-01-01T00:00:00.000Z");
        expect(listMentionedParticipantIds(db, item.id)).toEqual([agent.id, other.id]);
        expect(listMentionsForItem(db, item.id)).toHaveLength(2);

        replaceItemMentions(db, item.id, [agent.id], "2026-01-01T00:00:01.000Z");
        expect(listMentionedParticipantIds(db, item.id)).toEqual([agent.id]);

        const comment = createComment(db, { itemId: item.id, authorId: human.id, body: "cc @carol", createdAt: "2026-01-01T00:00:02.000Z" });
        replaceCommentMentions(db, item.id, comment.id, [other.id], "2026-01-01T00:00:02.000Z");
        expect(listMentionedParticipantIds(db, item.id).sort((a, b) => a - b)).toEqual([agent.id, other.id]);
        expect(listMentionsForItem(db, item.id).filter((m) => m.comment_id === comment.id)).toHaveLength(1);
      } finally {
        db.close();
      }
    });
  });
});

describe("history repository", () => {
  test("append and ordered list with actor names", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const item = makeItem(db, human.id);

        appendHistory(db, { itemId: item.id, actorId: human.id, field: "created", oldValue: null, newValue: null, createdAt: "2026-01-01T00:00:00.000Z" });
        appendHistory(db, { itemId: item.id, actorId: agent.id, field: "status", oldValue: "todo", newValue: "doing", createdAt: "2026-01-01T00:00:01.000Z" });

        const page = listHistory(db, item.id, { limit: 10 });
        expect(page.entries.map((h) => h.field)).toEqual(["created", "status"]);
        expect(page.entries[1]?.actor_name).toBe("bot");
        expect(page.entries[1]?.new_value).toBe("doing");
      } finally {
        db.close();
      }
    });
  });
});

describe("schema integrity", () => {
  test("required indexes exist", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const rows = db.query("SELECT name FROM sqlite_master WHERE type = 'index' AND name IS NOT NULL").all() as Array<{ name: string }>;
        const names = new Set(rows.map((r) => r.name));
        for (const expected of [
          "idx_items_status_updated",
          "idx_items_assignee_status",
          "idx_comments_item_time",
          "idx_mentions_participant_item",
          "idx_mentions_item_body_unique",
          "idx_mentions_comment_unique",
          "idx_labels_name",
          "idx_history_item_time",
          "idx_api_tokens_digest",
          "idx_api_tokens_prefix",
        ]) {
          expect(names.has(expected), expected).toBe(true);
        }
      } finally {
        db.close();
      }
    });
  });

  test("foreign keys reject dangling references", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        expect(() => makeItem(db, 9999)).toThrow(/FOREIGN KEY/);
        const human = makeParticipant(db, "alice");
        expect(() => makeItem(db, human.id, { assigneeId: 9999 })).toThrow(/FOREIGN KEY/);
      } finally {
        db.close();
      }
    });
  });

  test("deleting an item cascades to comments, mentions, history, and labels", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const label = createLabel(db, { name: "bug", color: "#FF0000", createdAt: "2026-01-01T00:00:00.000Z" });
        const item = makeItem(db, human.id);
        createComment(db, { itemId: item.id, authorId: agent.id, body: "c", createdAt: "2026-01-01T00:00:00.000Z" });
        replaceItemMentions(db, item.id, [agent.id], "2026-01-01T00:00:00.000Z");
        setItemLabels(db, item.id, [label.id]);
        appendHistory(db, { itemId: item.id, actorId: human.id, field: "created", oldValue: null, newValue: null, createdAt: "2026-01-01T00:00:00.000Z" });

        deleteItem(db, item.id);
        expect(listComments(db, item.id, { limit: 10 }).comments).toHaveLength(0);
        expect(listMentionsForItem(db, item.id)).toHaveLength(0);
        expect(listHistory(db, item.id, { limit: 10 }).entries).toHaveLength(0);
        expect(listLabelsForItem(db, item.id)).toHaveLength(0);
      } finally {
        db.close();
      }
    });
  });

  test("deleting a participant nulls assignees, cascades tokens, and blocks comment authors", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const item = makeItem(db, human.id, { assigneeId: agent.id });
        createToken(db, { participantId: agent.id, name: "t", tokenPrefix: "wb_x", secretDigest: "d1", createdAt: "2026-01-01T00:00:00.000Z" });

        db.query("DELETE FROM participants WHERE id = ?").run(agent.id);
        expect(getItemById(db, item.id)?.assignee_id).toBeNull();
        expect(findTokenByDigest(db, "d1")).toBeNull();

        createComment(db, { itemId: item.id, authorId: human.id, body: "c", createdAt: "2026-01-01T00:00:00.000Z" });
        expect(() => db.query("DELETE FROM participants WHERE id = ?").run(human.id)).toThrow(/FOREIGN KEY/);
      } finally {
        db.close();
      }
    });
  });
});
