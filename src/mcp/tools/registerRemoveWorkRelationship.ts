import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerRemoveWorkRelationship(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "remove_work_relationship",
    {
      description: "Remove one relationship by its id from the selected work item.",
      inputSchema: { id: idSchema, relationshipId: idSchema },
    },
    ({ id, relationshipId }) => {
      try {
        return jsonTool(service.deleteRelationship(actor, id, { relationshipId }));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
