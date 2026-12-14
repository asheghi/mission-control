// Unit tests for the Insights dashboard's pure layer
// (src/web/features/insights/data/): response validation, percentage maths,
// chart scaling, date labels, workload ordering, and activity sentences.
import { describe, expect, test } from "bun:test";
import { activityText } from "../../../src/web/features/insights/data/activityText";
import { barWidth } from "../../../src/web/features/insights/data/barWidth";
import { describeActivity } from "../../../src/web/features/insights/data/describeActivity";
import { insightsFromResponse } from "../../../src/web/features/insights/data/insightsFromResponse";
import { longDate } from "../../../src/web/features/insights/data/longDate";
import { niceScale } from "../../../src/web/features/insights/data/niceScale";
import { percent } from "../../../src/web/features/insights/data/percent";
import { shares } from "../../../src/web/features/insights/data/shares";
import { shortDate } from "../../../src/web/features/insights/data/shortDate";
import { summarizeThroughput } from "../../../src/web/features/insights/data/summarizeThroughput";
import { workloadRows } from "../../../src/web/features/insights/data/workloadRows";
import type { ActivityEntry } from "../../../src/web/features/insights/data/types";

const totals = {
  total: 10, open: 6, todo: 3, doing: 2, blocked: 1, done: 4,
  openPoints: 8, donePoints: 5, unassignedOpen: 1, overdue: 2, dueThisWeek: 3,
};
const validInsights = {
  today: "2026-12-13",
  totals,
  byType: [], byPriority: [], byAssignee: [], byLabel: [], throughput: [],
  overdueItems: [], dueSoonItems: [], activity: [],
};

describe("insightsFromResponse", () => {
  test("accepts an envelope or its data", () => {
    expect(insightsFromResponse({ data: validInsights })?.today).toBe("2026-12-13");
    expect(insightsFromResponse(validInsights)?.totals.open).toBe(6);
  });

  test("rejects malformed shapes", () => {
    expect(insightsFromResponse(null)).toBeNull();
    expect(insightsFromResponse({ data: { ...validInsights, totals: { ...totals, open: "6" } } })).toBeNull();
    expect(insightsFromResponse({ data: { ...validInsights, activity: undefined } })).toBeNull();
    expect(insightsFromResponse({ data: { ...validInsights, today: 5 } })).toBeNull();
  });
});

describe("percent and shares", () => {
  test("percent rounds, clamps, and handles empty totals", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(5, 0)).toBe(0);
    expect(percent(0, 10)).toBe(0);
    expect(percent(12, 10)).toBe(100);
  });

  test("shares always sum to 100 when anything is non-zero", () => {
    expect(shares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(shares([32, 7, 3, 27]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(shares([0, 5, 0])).toEqual([0, 100, 0]);
    expect(shares([0, 0])).toEqual([0, 0]);
    expect(shares([-3, Number.NaN, 2])).toEqual([0, 0, 100]);
  });

  test("barWidth scales against the max and keeps tiny values visible", () => {
    expect(barWidth(5, 10)).toBe(50);
    expect(barWidth(1, 1000)).toBe(2);
    expect(barWidth(1, 1000, 0)).toBeCloseTo(0.1);
    expect(barWidth(0, 10)).toBe(0);
    expect(barWidth(3, 0)).toBe(0);
  });
});

describe("niceScale", () => {
  test("an empty chart still gets a readable axis", () => {
    expect(niceScale(0)).toEqual({ top: 4, ticks: [0, 1, 2, 3, 4] });
  });

  test("tops round up to integer steps that cover the max", () => {
    expect(niceScale(68)).toEqual({ top: 80, ticks: [0, 20, 40, 60, 80] });
    expect(niceScale(2)).toEqual({ top: 2, ticks: [0, 1, 2] });
    expect(niceScale(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] });
    for (const max of [1, 3, 9, 13, 25, 99, 101, 1234]) {
      const { top, ticks } = niceScale(max);
      expect(top).toBeGreaterThanOrEqual(max);
      expect(ticks[0]).toBe(0);
      expect(ticks[ticks.length - 1]).toBe(top);
      expect(ticks.every((tick) => Number.isInteger(tick))).toBe(true);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
  });
});

describe("dates", () => {
  test("shortDate formats calendar dates without timezone drift", () => {
    expect(shortDate("2026-11-03")).toBe("Nov 3");
    expect(shortDate("2026-01-01", 2026)).toBe("Jan 1");
    expect(shortDate("2025-12-29", 2026)).toBe("Dec 29, 2025");
    expect(shortDate("not a date")).toBe("not a date");
  });

  test("longDate includes the weekday", () => {
    expect(longDate("2026-12-13")).toBe("Sun, Dec 13, 2026");
  });
});

describe("summarizeThroughput", () => {
  test("totals, net change, and a scale over the busiest bar", () => {
    const summary = summarizeThroughput([
      { weekStart: "2026-11-30", created: 3, closed: 1 },
      { weekStart: "2026-12-07", created: 2, closed: 9 },
    ]);
    expect(summary.created).toBe(5);
    expect(summary.closed).toBe(10);
    expect(summary.net).toBe(5);
    expect(summary.scale.top).toBeGreaterThanOrEqual(9);
  });
});

describe("workloadRows", () => {
  const participants = [
    { id: 1, name: "ada", kind: "human" as const, avatarColor: "#123456" },
    { id: 2, name: "claude", kind: "agent" as const, avatarColor: "#654321" },
  ];

  test("busiest first, Unassigned last, links by participant id", () => {
    const rows = workloadRows([
      { assignee: null, todo: 9, doing: 0, blocked: 0, points: 0 },
      { assignee: { id: 1, name: "ada", kind: "human" }, todo: 1, doing: 1, blocked: 0, points: 3 },
      { assignee: { id: 2, name: "claude", kind: "agent" }, todo: 2, doing: 1, blocked: 1, points: 5 },
    ], participants);
    expect(rows.map((row) => row.name)).toEqual(["claude", "ada", "Unassigned"]);
    expect(rows[0]?.open).toBe(4);
    expect(rows[0]?.color).toBe("#654321");
    expect(rows[1]?.href).toBe("#/list?assignee=1");
    expect(rows[2]?.href).toBe("#/list?assignee=unassigned");
    expect(rows[2]?.kind).toBeNull();
  });
});

describe("describeActivity", () => {
  const entry = (field: string, oldValue: string | null, newValue: string | null): ActivityEntry => ({
    id: 1, itemId: 12, actorId: 4, actorName: "claude", field, oldValue, newValue,
    createdAt: "2026-12-13T10:00:00.000Z", itemTitle: "Fix login",
  });

  test("status changes read as moves, done as completion", () => {
    expect(activityText(entry("status", "todo", "doing"))).toBe("claude moved #12 Fix login to In progress");
    const done = describeActivity(entry("status", "doing", "done"));
    expect(done.action).toBe("completed");
    expect(done.status).toBe("done");
  });

  test("planning fields", () => {
    expect(activityText(entry("dueDate", null, "2026-12-20"), 2026)).toBe("claude set the due date on #12 Fix login to Dec 20");
    expect(describeActivity(entry("dueDate", "2026-12-20", null)).action).toBe("cleared the due date on");
    expect(activityText(entry("estimate", null, "1"))).toBe("claude estimated #12 Fix login at 1 point");
    expect(describeActivity(entry("estimate", null, "3")).detail).toBe("at 3 points");
    expect(describeActivity(entry("priority", "2", "0")).detail).toBe("to Urgent");
    expect(describeActivity(entry("type", "task", "bug")).detail).toBe("to Bug");
  });

  test("labels, assignees, and hierarchy", () => {
    expect(activityText(entry("label.added", null, "ui"))).toBe("claude added label ui to #12 Fix login");
    expect(activityText(entry("label.removed", "ui", null))).toBe("claude removed label ui from #12 Fix login");
    expect(describeActivity(entry("assignee", "(unassigned)", "ren")).detail).toBe("to ren");
    expect(describeActivity(entry("assignee", "ren", "(unassigned)")).action).toBe("unassigned");
    expect(describeActivity(entry("parent", "(none)", "#3 Epic")).detail).toBe("under #3 Epic");
    expect(describeActivity(entry("parent", "#3 Epic", "(none)")).detail).toBe("to the top level");
  });

  test("relationships decode their JSON descriptor and tolerate garbage", () => {
    expect(describeActivity(entry("relationship.added", null, JSON.stringify({ name: "duplicate_of", itemId: 9 }))).detail).toBe("to #9 as duplicate of");
    expect(describeActivity(entry("relationship.removed", JSON.stringify({ name: "related", itemId: 9 }), null)).detail).toBe("from #9");
    expect(describeActivity(entry("relationship.added", null, "{oops")).detail).toBeNull();
  });

  test("created and unknown fields", () => {
    expect(activityText(entry("created", null, null))).toBe("claude created #12 Fix login");
    expect(describeActivity(entry("mystery", null, null)).action).toBe("updated mystery on");
  });
});
