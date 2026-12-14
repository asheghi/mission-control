import type { ParsedArgs } from "../cli";

export function flag(args: ParsedArgs, name: string): boolean {
  return args.flags.get(name) === true;
}
