import { z } from "zod";
import type { Actor, WorkStatus } from "../../domain/types";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { countOpenItemsDueBetween } from "../../db/repositories/insights/countOpenItemsDueBetween";
import { countsByStatusAndType } from "../../db/repositories/insights/countsByStatusAndType";
import { lifecycleTimestampsSince } from "../../db/repositories/insights/lifecycleTimestampsSince";
import { openCountsByLabel } from "../../db/repositories/insights/openCountsByLabel";
import { openCountsByPriority } from "../../db/repositories/insights/openCountsByPriority";
import { openItemsDueBetween } from "../../db/repositories/insights/openItemsDueBetween";
import { openLoadByAssignee } from "../../db/repositories/insights/openLoadByAssignee";
import { recentActivity } from "../../db/repositories/insights/recentActivity";
import { toHistoryEntryDto } from "../dto/toHistoryEntryDto";
import { toLabelDto } from "../dto/toLabelDto";
import { addDays } from "./addDays";
import { mondayOf } from "./mondayOf";
import { toItemDtos } from "./toItemDtos";
import type { InsightsDto, ServiceContext } from "./types";

const insightsInputSchema = z.strictObject({
  /** The caller's local calendar date; due-date buckets are relative to it. */
  today: dueDateSchema.optional(),
});

/** Weeks of created/closed throughput the insights read returns. */
const INSIGHT_WEEKS = 8;
const INSIGHT_ITEM_LIMIT = 25;
const INSIGHT_ACTIVITY_LIMIT = 30;

/** Count instants per Monday-start week. */
function bucketByWeek(instants: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const instant of instants) {
    const week = mondayOf(instant.slice(0, 10));
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  return counts;
}

/** Weekly buckets: Monday-start UTC weeks, oldest first, ending with the current week. */
function throughputFor(ctx: ServiceContext, now: string): InsightsDto["throughput"] {
  const currentWeek = mondayOf(now.slice(0, 10));
  const weeks = Array.from({ length: INSIGHT_WEEKS }, (_, index) => addDays(currentWeek, (index - (INSIGHT_WEEKS - 1)) * 7));
  const firstWeek = weeks[0] ?? currentWeek;
  const lifecycle = lifecycleTimestampsSince(ctx.db, `${firstWeek}T00:00:00.000Z`);
  const created = bucketByWeek(lifecycle.created);
  const closed = bucketByWeek(lifecycle.closed);
  return weeks.map((weekStart) => ({
    weekStart,
    created: created.get(weekStart) ?? 0,
    closed: closed.get(weekStart) ?? 0,
  }));
}

export function insights(ctx: ServiceContext, _actor: Actor, input: unknown = {}): InsightsDto {
  const { db } = ctx;
  const parsed = parseInput(insightsInputSchema, input);
  const now = ctx.clock.now();
  const today = parsed.today ?? now.slice(0, 10);
  const weekAhead = addDays(today, 7);

  const statusType = countsByStatusAndType(db);
  const sum = (predicate: (row: (typeof statusType)[number]) => boolean, pick: (row: (typeof statusType)[number]) => number) =>
    statusType.filter(predicate).reduce((total, row) => total + pick(row), 0);
  const byStatus = (status: WorkStatus) => sum((row) => row.status === status, (row) => row.count);

  const load = openLoadByAssignee(db);
  const labelRows = openCountsByLabel(db);
  const priorityRows = openCountsByPriority(db);

  return {
    today,
    totals: {
      total: sum(() => true, (row) => row.count),
      open: sum((row) => row.status !== "done", (row) => row.count),
      todo: byStatus("todo"),
      doing: byStatus("doing"),
      blocked: byStatus("blocked"),
      done: byStatus("done"),
      openPoints: sum((row) => row.status !== "done", (row) => row.points ?? 0),
      donePoints: sum((row) => row.status === "done", (row) => row.points ?? 0),
      unassignedOpen: load
        .filter((row) => row.assignee_id === null)
        .reduce((total, row) => total + row.todo + row.doing + row.blocked, 0),
      overdue: countOpenItemsDueBetween(db, "", today),
      dueThisWeek: countOpenItemsDueBetween(db, today, weekAhead),
    },
    byType: (["feature", "user_story", "bug", "task"] as const).map((type) => ({
      type,
      open: sum((row) => row.work_item_type === type && row.status !== "done", (row) => row.count),
      done: sum((row) => row.work_item_type === type && row.status === "done", (row) => row.count),
    })),
    byPriority: ([0, 1, 2, 3] as const).map((priority) => ({
      priority,
      open: priorityRows.find((row) => row.priority === priority)?.count ?? 0,
    })),
    byAssignee: load.map((row) => ({
      assignee:
        row.assignee_id !== null && row.name !== null && row.kind !== null
          ? { id: row.assignee_id, name: row.name, kind: row.kind }
          : null,
      todo: row.todo,
      doing: row.doing,
      blocked: row.blocked,
      points: row.points ?? 0,
    })),
    byLabel: labelRows.map((row) => ({ label: toLabelDto(row), open: row.count })),
    throughput: throughputFor(ctx, now),
    overdueItems: toItemDtos(db, openItemsDueBetween(db, "", today, INSIGHT_ITEM_LIMIT)),
    dueSoonItems: toItemDtos(db, openItemsDueBetween(db, today, weekAhead, INSIGHT_ITEM_LIMIT)),
    activity: recentActivity(db, INSIGHT_ACTIVITY_LIMIT).map((row) => ({
      ...toHistoryEntryDto(row),
      itemTitle: row.item_title,
    })),
  };
}
