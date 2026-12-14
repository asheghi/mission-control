import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { z } from "zod";

export function registerMyWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "my_work",
    {
      description:
        "The calling participant's own work queue: items assigned to or mentioning them, open items first, then most recently updated.",
      inputSchema: {
        limit: z.number().int().min(1).max(100).optional(),
        cursor: z.string().max(512).optional(),
      },
    },
    (args) => {
      try {
        const result = service.myWork(actor, args);
        return jsonTool({ items: result.items, nextCursor: result.nextCursor });
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
