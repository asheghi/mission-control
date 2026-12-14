import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerGetWork(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "get_work",
    {
      description: "Fetch one work item by id, including parent, children, relationships, comments, and history.",
      inputSchema: { id: idSchema },
    },
    ({ id }) => {
      try {
        return jsonTool(service.getItem(actor, id));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
