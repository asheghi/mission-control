import type { McpToolResult } from "../error-result";

export function jsonTool(value: unknown): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}
