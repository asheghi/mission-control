import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerReorderWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "reorder_work",
    {
      description:
        "Move a work item within sibling backlog order. parentId null means root; beforeId null appends. Tasks cannot move to root.",
      inputSchema: {
        id: idSchema,
        parentId: idSchema.nullable(),
        beforeId: idSchema.nullable().optional(),
      },
    },
    ({ id, parentId, beforeId }) => {
      try {
        return jsonTool(service.reorderItem(actor, id, {
          parentId,
          ...(beforeId !== undefined ? { beforeId } : {}),
        }));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
