import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { WORK_ITEM_TYPE_RULE } from "./WORK_ITEM_TYPE_RULE";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { z } from "zod";

export function registerUpdateWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "update_work",
    {
      description:
        `Partially update a work item, including type or parentId. Only provided fields change. ${WORK_ITEM_TYPE_RULE}`,
      inputSchema: {
        id: idSchema,
        title: z.string().min(1).max(120).optional(),
        type: workItemTypeSchema.optional(),
        body: z.string().max(10_000).optional(),
        status: workStatusSchema.optional(),
        priority: z.number().int().min(0).max(3).optional(),
        assigneeId: z.number().int().positive().nullable().optional(),
        parentId: z.number().int().positive().nullable().optional(),
        labels: z.array(z.string().min(1).max(120)).optional(),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().describe("Calendar due date YYYY-MM-DD; null clears it."),
        estimate: z.number().int().min(0).max(999).nullable().optional().describe("Relative size in points; null clears it."),
      },
    },
    ({ id, ...patch }) => {
      try {
        const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
        const result = service.updateItem(actor, id, defined);
        return jsonTool({ ...result, changedFields: result.changedFields });
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
