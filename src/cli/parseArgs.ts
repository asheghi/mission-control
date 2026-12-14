import type { ParsedArgs } from "../cli";

export function parseArgs(argv: readonly string[], valueFlags: ReadonlySet<string>): ParsedArgs {
  const flags = new Map<string, string | boolean>();
  const positionals: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token !== undefined && token.startsWith("--")) {
      const name = token.slice(2);
      if (valueFlags.has(name)) {
        const value = argv[index + 1];
        flags.set(name, value ?? "");
        index += 1;
      } else {
        flags.set(name, true);
      }
    } else if (token !== undefined) {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}
