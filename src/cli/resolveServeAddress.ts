import type { ParsedArgs } from "../cli";
import { fail } from "./fail";
import { value } from "./value";

/** Bind address and port for `serve`, from flags and WORKBOARD_PORT. */
export function resolveServeAddress(args: ParsedArgs): { host: string; urlHost: string; port: number } {
  const hostArg = value(args, "host") ?? "127.0.0.1";
  // Accept either CLI spelling of IPv6; sockets need the bare address, URLs
  // need exactly one pair of brackets.
  const host = hostArg.startsWith("[") && hostArg.endsWith("]") ? hostArg.slice(1, -1) : hostArg;
  const urlHost = host.includes(":") ? `[${host}]` : host;
  const portRaw = value(args, "port") ?? process.env.WORKBOARD_PORT ?? "8765";
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) fail(`invalid port: ${portRaw}`);
  return { host, urlHost, port };
}
