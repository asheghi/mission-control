import type { Options } from "../dev-common";
import { devOrigin } from "./devOrigin";

export function parseOptions(argv: readonly string[]): Options {
  const flags = new Map<string, string>();
  const switches = new Set<string>();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--") continue;
    if (token === "--seed") { switches.add("seed"); continue; }
    if (token === undefined || !["--dir", "--as", "--host", "--port", "--route"].includes(token)) {
      throw new Error("unknown development option");
    }
    const next = argv[index + 1];
    if (next === undefined || next.trim() === "" || next.startsWith("--")) {
      throw new Error(`missing value for ${token}`);
    }
    flags.set(token.slice(2), next);
    index += 1;
  }
  const port = Number(flags.get("port") ?? process.env.WORKBOARD_PORT ?? 8765);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`invalid --port: ${flags.get("port")}`);
  }
  devOrigin(flags.get("host") ?? "127.0.0.1", port);
  return {
    // The current directory doubles as the data directory: `workboard.sqlite`
    // and `workboard.pid` are created right here. Those files are gitignored
    // (see .gitignore), so a checkout never shows the board in git. Pass
    // `--dir <path>` to keep the board somewhere else.
    dataDir: flags.get("dir") ?? process.cwd(),
    participant: flags.get("as") ?? "dev",
    host: flags.get("host") ?? "127.0.0.1",
    port,
    route: flags.get("route") ?? "#/backlog",
    seed: switches.has("seed") || flags.has("seed"),
  };
}
