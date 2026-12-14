import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { WORK_ITEM_TYPE_RULE } from "./WORK_ITEM_TYPE_RULE";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { z } from "zod";

export function registerCreateWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "create_work",
    {
      description:
        `Create a work item: title plus optional type, body, priority, assigneeId, parentId, labels, dueDate, and estimate. ${WORK_ITEM_TYPE_RULE}`,
      inputSchema: {
        title: z.string().min(1).max(120),
        type: workItemTypeSchema.optional(),
        body: z.string().max(10_000).optional(),
        priority: z.number().int().min(0).max(3).optional(),
        assigneeId: z.number().int().positive().nullable().optional(),
        parentId: z.number().int().positive().nullable().optional(),
        labels: z.array(z.string().min(1).max(120)).optional(),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().describe("Calendar due date YYYY-MM-DD; null clears it."),
        estimate: z.number().int().min(0).max(999).nullable().optional().describe("Relative size in points; null clears it."),
      },
    },
    (args) => {
      try {
        return jsonTool(service.createItem(actor, args));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
