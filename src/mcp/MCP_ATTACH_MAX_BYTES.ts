/**
 * Ceiling for an attachment that travels through a JSON tool argument.
 *
 * Base64 inflates by about a third and the whole payload is buffered, so a tool
 * call is the wrong transport for real media. This limit exists to make the
 * boundary explicit and refusable rather than to encourage it: anything larger
 * belongs on the REST upload route.
 */
export const MCP_ATTACH_MAX_BYTES = 4 * 1024 * 1024;
