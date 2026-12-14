import { describe, expect, test } from "bun:test";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { createLabel } from "../../../src/db/repositories/labels/createLabel";
import { getLabelByName } from "../../../src/db/repositories/labels/getLabelByName";
import { labelsForItems } from "../../../src/db/repositories/labels/labelsForItems";
import { listLabels } from "../../../src/db/repositories/labels/listLabels";
import { listLabelsForItem } from "../../../src/db/repositories/labels/listLabelsForItem";
import { setItemLabels } from "../../../src/db/repositories/labels/setItemLabels";
import { getParticipantById } from "../../../src/db/repositories/participants/getParticipantById";
import { getParticipantByName } from "../../../src/db/repositories/participants/getParticipantByName";
import { listParticipants } from "../../../src/db/repositories/participants/listParticipants";
import { createToken } from "../../../src/db/repositories/tokens/createToken";
import { findTokenByDigest } from "../../../src/db/repositories/tokens/findTokenByDigest";
import { revokeToken } from "../../../src/db/repositories/tokens/revokeToken";
import { touchToken } from "../../../src/db/repositories/tokens/touchToken";
import { withTempDataDir } from "../../helpers/withTempDataDir";
import { makeParticipant } from "../../helpers/db/makeParticipant";
import { makeItem } from "../../helpers/db/makeItem";

describe("participant repository", () => {
  test("create, get by id, get by name (case-insensitive), list", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const alice = makeParticipant(db, "Alice", "human");
        expect(alice.name).toBe("Alice");
        expect(alice.kind).toBe("human");

        expect(getParticipantById(db, alice.id)?.name).toBe("Alice");
        expect(getParticipantById(db, 9999)).toBeNull();

        // Names are COLLATE NOCASE: lookup is case-insensitive.
        expect(getParticipantByName(db, "alice")?.id).toBe(alice.id);
        expect(getParticipantByName(db, "ALICE")?.id).toBe(alice.id);
        expect(getParticipantByName(db, "nobody")).toBeNull();

        // Duplicate names conflict regardless of case.
        expect(() => makeParticipant(db, "ALICE")).toThrow(/UNIQUE/);

        const agent = makeParticipant(db, "bob-agent", "agent");
        const names = listParticipants(db).map((p) => p.name);
        expect(names).toEqual(["Alice", "bob-agent"]);
        expect(agent.kind).toBe("agent");
      } finally {
        db.close();
      }
    });
  });
});

describe("label repository", () => {
  test("create, get, list, item assignment, batch lookup", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const bug = createLabel(db, { name: "bug", color: "#FF0000", createdAt: "2026-01-01T00:00:00.000Z" });
        const docs = createLabel(db, { name: "docs", color: "#00FF00", createdAt: "2026-01-01T00:00:00.000Z" });

        expect(getLabelByName(db, "BUG")?.id).toBe(bug.id);
        expect(getLabelByName(db, "missing")).toBeNull();
        expect(listLabels(db).map((l) => l.name)).toEqual(["bug", "docs"]);

        const item = makeItem(db, human.id, { title: "labeled" });
        setItemLabels(db, item.id, [bug.id, docs.id]);
        expect(listLabelsForItem(db, item.id).map((l) => l.name)).toEqual(["bug", "docs"]);

        const batch = labelsForItems(db, [item.id]);
        expect(batch.get(item.id)?.map((l) => l.name)).toEqual(["bug", "docs"]);
        expect(labelsForItems(db, []).size).toBe(0);

        // Replacing keeps exactly the new set.
        setItemLabels(db, item.id, [docs.id]);
        expect(listLabelsForItem(db, item.id).map((l) => l.name)).toEqual(["docs"]);
      } finally {
        db.close();
      }
    });
  });
});

describe("token repository", () => {
  test("create, find by digest, touch, revoke", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const token = createToken(db, {
          participantId: human.id,
          name: "bootstrap",
          tokenPrefix: "wb_abc12",
          secretDigest: "digest-1",
          createdAt: "2026-01-01T00:00:00.000Z",
        });
        expect(token.token_prefix).toBe("wb_abc12");

        expect(findTokenByDigest(db, "digest-1")?.id).toBe(token.id);
        expect(findTokenByDigest(db, "unknown")).toBeNull();

        touchToken(db, token.id, "2026-01-02T00:00:00.000Z");
        expect(findTokenByDigest(db, "digest-1")?.last_used_at).toBe("2026-01-02T00:00:00.000Z");

        expect(revokeToken(db, token.id, "2026-01-03T00:00:00.000Z")).toBe(true);
        const revoked = findTokenByDigest(db, "digest-1");
        expect(revoked?.revoked_at).toBe("2026-01-03T00:00:00.000Z");
        // Revoking twice changes nothing.
        expect(revokeToken(db, token.id, "2026-01-04T00:00:00.000Z")).toBe(false);
        expect(revoked?.revoked_at).toBe("2026-01-03T00:00:00.000Z");
      } finally {
        db.close();
      }
    });
  });
});
