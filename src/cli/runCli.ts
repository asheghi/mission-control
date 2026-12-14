import { join } from "node:path";
import { WorkboardError } from "../domain/errors/WorkboardError";
import { APP_VERSION } from "../version";
import { boundedDiagnostic } from "../observability/diagnostic";
import type { ParsedArgs, CommandContext } from "../cli";
import { value } from "./value";
import { parseArgs } from "./parseArgs";
import { runInit } from "./runInit";
import { runAdd } from "./runAdd";
import { runList } from "./runList";
import { runView } from "./runView";
import { runUpdate } from "./runUpdate";
import { runComment } from "./runComment";
import { runRelationship } from "./runRelationship";
import { runReorder } from "./runReorder";
import { runMcpCommand } from "./runMcpCommand";
import { runServeCommand } from "./runServeCommand";
import { runToken } from "./runToken";
import { runParticipant } from "./runParticipant";
import { runBackup } from "./runBackup";
import { runSeed } from "./runSeed";
import { runRestore } from "./runRestore";
import { runDoctorCommand } from "./runDoctorCommand";
import { CliExit } from "./CliExit";

function resolveDataDir(args: ParsedArgs): string {
  return value(args, "dir") ?? value(args, "data") ?? process.env.WORKBOARD_DATA_DIR ?? join(process.cwd(), "workboard-data");
}

// ---------------------------------------------------------------------------
// Entry

// A PM plus its workers all call the CLI against one data directory, so a
// write can lose the SQLite write lock and fail with "database is locked".
// busy_timeout cannot rescue that case: the lock conflict surfaces as
// SQLITE_BUSY_SNAPSHOT, which SQLite returns at once. Each command opens and
// closes its own connection and a failed write transaction rolls back, so
// re-running the whole command is safe and beats losing an update.
const CLI_MAX_ATTEMPTS = 3;

const CLI_RETRY_MS = 40;

function isTransientDatabaseFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /database is locked|database table is locked|SQLITE_BUSY|SQLITE_LOCKED|unable to open database file/i.test(
    message,
  );
}

export async function runCli(argv: readonly string[], attempt = 1): Promise<number> {
  try {
    if (argv.includes("--version") || argv.includes("-v")) {
      console.log(APP_VERSION);
      return 0;
    }

    // Global flags may appear before the command; skip them (and their values)
    // to find the command token.
    const globalValueFlags = new Set(["--data", "--dir", "--as"]);
    let commandIndex = 0;
    while (commandIndex < argv.length) {
      const token = argv[commandIndex];
      if (token === "--json") {
        commandIndex += 1;
        continue;
      }
      if (token !== undefined && globalValueFlags.has(token)) {
        commandIndex += 2;
        continue;
      }
      break;
    }
    const command = argv[commandIndex];
    const rest =
      command === undefined
        ? [...argv]
        : [...argv.slice(0, commandIndex), ...argv.slice(commandIndex + 1)];

    // Global flags may appear anywhere; carve them out for the shared context.
    const isGlobalValueFlag = (token: string | undefined): boolean => token === "--data" || token === "--dir" || token === "--as";
    const globalArgs = parseArgs(rest, new Set(["data", "dir", "as"]));
    const ctx: CommandContext = { globalArgs, dataDir: resolveDataDir(globalArgs) };
    const commandArgs = rest.filter((token, index) => {
      if (isGlobalValueFlag(token)) return false;
      const previous = rest[index - 1];
      return !isGlobalValueFlag(previous);
    });

    switch (command) {
      case "init":
        return runInit(ctx, commandArgs);
      case "add":
        return runAdd(ctx, commandArgs);
      case "list":
        return runList(ctx, commandArgs);
      case "view":
        return runView(ctx, commandArgs);
      case "update":
        return runUpdate(ctx, commandArgs);
      case "comment":
        return runComment(ctx, commandArgs);
      case "relationship":
        return runRelationship(ctx, commandArgs);
      case "reorder":
        return runReorder(ctx, commandArgs);
      case "mcp":
        return await runMcpCommand(ctx);
      case "serve":
        return await runServeCommand(ctx, commandArgs);
      case "token":
        return runToken(ctx, commandArgs);
      case "participant":
        return runParticipant(ctx, commandArgs);
      case "backup":
        return await runBackup(ctx, commandArgs);
      case "seed":
        return runSeed(ctx, commandArgs);
      case "restore":
        return await runRestore(ctx, commandArgs);
      case "doctor":
        return await runDoctorCommand(ctx, commandArgs);
      case "help":
      case "--help":
      case "-h":
      case undefined:
        printUsage();
        return command === undefined ? 1 : 0;
      default:
        printUsage();
        return 1;
    }
  } catch (error) {
    if (error instanceof CliExit) return error.code;
    // Long-running commands own their connection for their whole lifetime, so a
    // retry would restart a server instead of a write.
    const longRunning = argv.includes("serve") || argv.includes("mcp");
    if (!longRunning && attempt < CLI_MAX_ATTEMPTS && isTransientDatabaseFailure(error)) {
      Bun.sleepSync(CLI_RETRY_MS * attempt);
      return runCli(argv, attempt + 1);
    }
    if (error instanceof WorkboardError) {
      console.error(`workboard: ${error.message}`);
      return 1;
    }
    // An unexpected failure is still a local operator's problem to fix, so the
    // class name and a bounded single-line message are recorded. Credentials and
    // item content are never collected into this diagnostic (see the helper).
    console.error(`workboard: unexpected error: ${boundedDiagnostic(error)}`);
    return 1;
  }
}

function printUsage(): void {
  console.error(
    [
      `workboard ${APP_VERSION} — local-first work tracking`,
      "",
      "Usage: workboard <command> [options]",
      "",
      "Commands:",
      "  init [--admin <name>]      Create data dir, database, and the default human participant (default: admin); prints its access token once unless --hide-token",
      "  add <title> [options]       Create an item (--type --parent --body --priority --labels --assignee --due --estimate)",
      "  list [filters]              List items (--type --status --assignee --label --q --due-before --limit --cursor)",
      "  view <id>                   Show one item with relationships, comments, and history",
      "  update <id> [fields]        Patch fields (--type --parent --detach --due <date|none> --estimate <n|none> and existing fields)",
      "  comment <id> <text>         Comment on an item (@name mentions notify)",
      "  relationship <action> ...  Add, remove, or list item relationships",
      "  reorder <id> [options]      Move item (--parent <id|root> --before <id|end>)",
      "  serve [--host] [--port]     Run the HTTP server (REST + MCP); prints a sign-in link with a self-issued session token (unless --hide-token); --token uses your plaintext instead",
      "  participant add             Add a participant (--name <name> --kind human|agent); no args lists",
      "  participant rename <n>      Rename a participant (--name <new name>)",
      "  token create                Issue an API token (--participant <name> --name <label>)",
      "  token revoke                Revoke a token (--id <id>)",
      "  seed [--reset]              Fill an empty board with development data (--reset replaces existing work items)",
      "  backup                      Consistent snapshot (--output <file>)",
      "  restore                     Restore a backup (--input <file>, --force to overwrite)",
      "  doctor                      Health checks (data dir, integrity, schema, FKs, counts, port)",
      "  mcp                         Serve MCP over stdio",
      "",
      "Global options: --dir <path> (alias: --data)  --as <participant>  --json  --version",
    ].join("\n"),
  );
}
