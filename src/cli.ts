// CLI (Task 11). Local commands open SQLite directly (decided default); the
// 'serve' command exposes REST + MCP over HTTP on the loopback interface.
// Human-readable output by default, machine-readable with --json.

export interface ParsedArgs {
  readonly flags: Map<string, string | boolean>;
  readonly positionals: string[];
}

export interface CommandContext {
  readonly globalArgs: ParsedArgs;
  readonly dataDir: string;
}
