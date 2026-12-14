// The MCP tools exposed to agents (14: my_work, list_work, get_work,
// create_work, update_work, comment, add_work_relationship,
// remove_work_relationship, reorder_work, plus the attachment tools). The
// server instance is built per request/call and bound to the actor derived
// from the presented credential — never from tool arguments.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../domain/types";
import type { WorkboardService } from "../app/workboard";
import { APP_VERSION } from "../version";
import { registerMyWork } from "./tools/registerMyWork";
import { registerListWork } from "./tools/registerListWork";
import { registerGetWork } from "./tools/registerGetWork";
import { registerCreateWork } from "./tools/registerCreateWork";
import { registerUpdateWork } from "./tools/registerUpdateWork";
import { registerAddWorkRelationship } from "./tools/registerAddWorkRelationship";
import { registerRemoveWorkRelationship } from "./tools/registerRemoveWorkRelationship";
import { registerReorderWork } from "./tools/registerReorderWork";
import { registerComment } from "./tools/registerComment";
import { registerListAttachments } from "./tools/registerListAttachments";
import { registerGetAttachment } from "./tools/registerGetAttachment";
import { registerViewAttachment } from "./tools/registerViewAttachment";
import { registerAttachFile } from "./tools/registerAttachFile";
import { registerDeleteAttachment } from "./tools/registerDeleteAttachment";

export function buildMcpServer(service: WorkboardService, actor: Actor): McpServer {
  const server = new McpServer({ name: "workboard", version: APP_VERSION });
  registerMyWork(server, service, actor);
  registerListWork(server, service, actor);
  registerGetWork(server, service, actor);
  registerCreateWork(server, service, actor);
  registerUpdateWork(server, service, actor);
  registerAddWorkRelationship(server, service, actor);
  registerRemoveWorkRelationship(server, service, actor);
  registerReorderWork(server, service, actor);
  registerComment(server, service, actor);
  registerListAttachments(server, service, actor);
  registerGetAttachment(server, service, actor);
  registerViewAttachment(server, service, actor);
  registerAttachFile(server, service, actor);
  registerDeleteAttachment(server, service, actor);
  return server;
}
