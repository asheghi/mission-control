import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { runDoctor as doctorChecks } from "../maintenance/backup/runDoctor";
import { doctorAttachmentChecks } from "../maintenance/backup/doctorAttachmentChecks";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { value } from "./value";
import { fail } from "./fail";

export async function runDoctorCommand(ctx: CommandContext, rest: readonly string[]): Promise<number> {
  const args = parseArgs(rest, new Set(["host", "port"]));
  const portRaw = value(args, "port") ?? "8765";
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) fail(`invalid port: ${portRaw}`);
  const hostArg = value(args, "host");
  const { healthy, checks } = doctorChecks(ctx.dataDir, {
    ...(hostArg !== undefined ? { host: hostArg } : {}),
    port,
  });
  // Attachment storage is checked against the configured backend, so a board
  // that stores media remotely reports on the place it actually uses.
  const { store } = resolveBlobStore({ dataDir: ctx.dataDir });
  const attachmentChecks = await doctorAttachmentChecks(ctx.dataDir, store);
  const allChecks = [...checks, ...attachmentChecks];
  for (const check of allChecks) {
    console.log(`${check.ok ? "[ok]" : "[FAIL]"} ${check.name}: ${check.detail}`);
  }
  const allHealthy = healthy && attachmentChecks.every((check) => check.ok);
  console.log(allHealthy ? "workboard: healthy" : "workboard: unhealthy");
  return allHealthy ? 0 : 1;
}
