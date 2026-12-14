import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { idSchema } from "./idSchema";
import { itemRelationshipNameSchema } from "../../domain/validation/itemRelationshipNameSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerAddWorkRelationship(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "add_work_relationship",
    {
      description:
        "Add a non-hierarchical relationship relative to id: related, predecessor, successor, duplicate, or duplicate_of.",
      inputSchema: { id: idSchema, name: itemRelationshipNameSchema, itemId: idSchema },
    },
    ({ id, name, itemId }) => {
      try {
        return jsonTool(service.createRelationship(actor, id, { name, itemId }));
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
