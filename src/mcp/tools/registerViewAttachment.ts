import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import { MCP_INLINE_IMAGE_MAX_BYTES } from "../../domain/attachments/MCP_INLINE_IMAGE_MAX_BYTES";
import { idSchema } from "./idSchema";
import { jsonTool } from "./jsonTool";
import { mcpErrorResult } from "../error-result";
import { mediaKindOf } from "../../domain/attachments/mediaKindOf";

export function registerViewAttachment(server: McpServer, service: WorkboardService, actor: Actor): void {
  server.registerTool(
    "view_attachment",
    {
      description:
        `Return a small raster image (png, jpeg, webp, gif) up to ${MCP_INLINE_IMAGE_MAX_BYTES / (1024 * 1024)} MiB ` +
        "as an image the model can see. Video and larger images are refused: fetch those from contentPath over REST.",
      inputSchema: { id: idSchema },
    },
    async ({ id }) => {
      try {
        const attachment = service.getAttachment(actor, id);
        const kind = mediaKindOf(attachment.mediaType);
        if (kind === "video") {
          return jsonTool({
            error: "view_attachment does not return video.",
            attachment,
            hint: `Fetch ${attachment.contentPath} over REST instead.`,
          });
        }
        if (attachment.sizeBytes > MCP_INLINE_IMAGE_MAX_BYTES) {
          return jsonTool({
            error: `Image is larger than the ${MCP_INLINE_IMAGE_MAX_BYTES / (1024 * 1024)} MiB inline limit.`,
            attachment,
            hint: `Fetch ${attachment.contentPath} over REST instead.`,
          });
        }
        const opened = await service.openAttachment(actor, id);
        const bytes = new Uint8Array(await new Response(opened.body).arrayBuffer());
        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ attachment }) },
            { type: "image" as const, data: Buffer.from(bytes).toString("base64"), mimeType: attachment.mediaType },
          ],
        };
      } catch (error) {
        return mcpErrorResult(error);
      }
    },
  );
}
