import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerGetAttachment(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "get_attachment",
    {
      description: "Fetch one attachment's metadata by id. Never the stored object key.",
      inputSchema: { id: idSchema },
    },
    ({ id }) => {
      try {
        return jsonTool(service.getAttachment(actor, id));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
