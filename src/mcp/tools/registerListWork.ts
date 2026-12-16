import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { WORK_ITEM_TYPE_RULE } from "./WORK_ITEM_TYPE_RULE";
import { WORK_ITEM_TYPE_VALUES } from "./WORK_ITEM_TYPE_VALUES";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { resolveItemQuery } from "../../app/item-query";
import { ITEM_SORT_FIELDS } from "../../domain/sort/ITEM_SORT_FIELDS";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { z } from "zod";

const dateArg = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export function registerListWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "list_work",
    {
      description:
        `List work items with optional type (${WORK_ITEM_TYPE_VALUES}), status, priority, assignee, label, text, due-date and created/updated range filters, a sort order, and pagination. ${WORK_ITEM_TYPE_RULE}`,
      inputSchema: {
        status: workStatusSchema.optional(),
        type: workItemTypeSchema.optional(),
        priority: z.array(prioritySchema).min(1).max(4).optional().describe("Any of these priorities (0 = most urgent)."),
        assignee: z.string().min(1).max(120).optional(),
        label: z.string().min(1).max(120).optional(),
        q: z.string().max(200).optional(),
        dueBefore: dateArg.optional().describe("Only unfinished items due strictly before this YYYY-MM-DD date (overdue)."),
        dueFrom: dateArg.optional().describe("Due on or after this YYYY-MM-DD date (any status)."),
        dueTo: dateArg.optional().describe("Due on or before this YYYY-MM-DD date (any status)."),
        hasDueDate: z.boolean().optional().describe("true: only items with a due date; false: only items without one."),
        createdAfter: z.string().max(40).optional().describe("Created at or after this ISO-8601 instant."),
        createdBefore: z.string().max(40).optional().describe("Created strictly before this ISO-8601 instant."),
        updatedAfter: z.string().max(40).optional().describe("Updated at or after this ISO-8601 instant."),
        updatedBefore: z.string().max(40).optional().describe("Updated strictly before this ISO-8601 instant."),
        sort: z.string().max(20).optional().describe(`Sort field (${ITEM_SORT_FIELDS.join(", ")}), "-" prefix for descending. Default -updated.`),
        limit: z.number().int().min(1).max(100).optional(),
        cursor: z.string().max(512).optional(),
      },
    },
    (args) => {
      try {
        const { filter, emptyResult } = resolveItemQuery(service, actor, args);
        if (emptyResult) return jsonTool({ items: [], nextCursor: null });
        const result = service.listItems(actor, filter);
        return jsonTool({ items: result.items, nextCursor: result.nextCursor });
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
