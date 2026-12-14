import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerDeleteAttachment(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "delete_attachment",
    {
      description: "Delete an attachment and its stored bytes.",
      inputSchema: { id: idSchema },
    },
    async ({ id }) => {
      try {
        await service.deleteAttachment(actor, id);
        return jsonTool({ id, deleted: true });
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
