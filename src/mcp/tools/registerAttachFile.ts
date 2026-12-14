import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { ATTACHMENT_MEDIA_TYPES } from "../../domain/attachments/ATTACHMENT_MEDIA_TYPES";
import { MCP_ATTACH_MAX_BYTES } from "../MCP_ATTACH_MAX_BYTES";
import { decodeBase64 } from "./decodeBase64";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { maxBytesFor } from "../../domain/attachments/maxBytesFor";
import { mcpErrorResult } from "../error-result";
import { streamBody } from "../../api/response/streamBody";
import { z } from "zod";

export function registerAttachFile(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "attach_file",
    {
      description:
        `Attach one image or video to a work item. Content is base64 in the request, so it is intentionally capped at ` +
        `${MCP_ATTACH_MAX_BYTES / (1024 * 1024)} MiB; larger media, and video of any size worth sending, must use the REST ` +
        `route POST /api/items/<id>/attachments. Accepted media types: ${ATTACHMENT_MEDIA_TYPES.join(", ")}; ` +
        "the declared mediaType is verified against the bytes.",
      inputSchema: {
        id: idSchema,
        filename: z.string().min(1).max(255),
        mediaType: z.enum(ATTACHMENT_MEDIA_TYPES),
        contentBase64: z.string().min(1),
      },
    },
    async ({ id, filename, mediaType, contentBase64 }) => {
      try {
        const bytes = decodeBase64(contentBase64, MCP_ATTACH_MAX_BYTES);
        const request = new Request("http://localhost/upload", {
          method: "POST",
          headers: { "content-type": mediaType },
          body: new Blob([bytes]).stream(),
        });
        const attachment = await service.uploadAttachment(actor, {
          itemId: id,
          declaredMediaType: mediaType,
          filename,
          body: streamBody(request, maxBytesFor(mediaType), 64),
        });
        return jsonTool(attachment);
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
