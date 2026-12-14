import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { WORK_ITEM_TYPE_RULE } from "./WORK_ITEM_TYPE_RULE";
import { WORK_ITEM_TYPE_VALUES } from "./WORK_ITEM_TYPE_VALUES";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { resolveItemQuery } from "../../app/item-query";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { z } from "zod";

export function registerListWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "list_work",
    {
      description:
        `List work items with optional type (${WORK_ITEM_TYPE_VALUES}), status, assignee, label, text, overdue (dueBefore), and pagination filters. ${WORK_ITEM_TYPE_RULE}`,
      inputSchema: {
        status: workStatusSchema.optional(),
        type: workItemTypeSchema.optional(),
        assignee: z.string().min(1).max(120).optional(),
        label: z.string().min(1).max(120).optional(),
        q: z.string().max(200).optional(),
        dueBefore: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Only unfinished items due strictly before this YYYY-MM-DD date (overdue)."),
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
