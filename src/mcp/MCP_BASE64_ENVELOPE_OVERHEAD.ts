import { MCP_ATTACH_MAX_BYTES } from "./MCP_ATTACH_MAX_BYTES";

/**
 * Headroom a JSON-RPC envelope needs around a base64 payload.
 *
 * Base64 is 4 characters per 3 bytes, plus the JSON quoting, the method and
 * argument names, and a request id. Without this allowance the transport's body
 * cap would sit below the size the tool advertises, and a full-size attachment
 * would be rejected as 413 before the tool ever saw it.
 */
export const MCP_BASE64_ENVELOPE_OVERHEAD = Math.ceil((MCP_ATTACH_MAX_BYTES * 4) / 3) + 64 * 1024;
