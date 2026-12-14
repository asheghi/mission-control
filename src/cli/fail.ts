import { CliExit } from "./CliExit";

export function fail(message: string): never {
  console.error(`workboard: ${message}`);
  throw new CliExit(1);
}
