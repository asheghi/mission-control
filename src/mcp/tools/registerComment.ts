import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { z } from "zod";

export function registerComment(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "comment",
    {
      description:
        "Add a comment to a work item. Mentions (@name) notify the mentioned participant and surface the item in their queue.",
      inputSchema: {
        id: idSchema,
        body: z.string().min(1).max(10_000),
      },
    },
    ({ id, body }) => {
      try {
        const result = service.addComment(actor, id, { body });
        return jsonTool(result);
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
