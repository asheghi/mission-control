import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { ATTACHMENT_MEDIA_TYPES } from "../../domain/attachments/ATTACHMENT_MEDIA_TYPES";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";

export function registerListAttachments(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "list_attachments",
    {
      description:
        `List the files attached to a work item (id, filename, mediaType, sizeBytes, contentPath). ` +
        `Accepted media types: ${ATTACHMENT_MEDIA_TYPES.join(", ")}. ` +
        "Fetch the bytes from contentPath with REST, or use view_attachment for a small image.",
      inputSchema: { id: idSchema },
    },
    ({ id }) => {
      try {
        return jsonTool({ attachments: service.listItemAttachments(actor, id) });
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
