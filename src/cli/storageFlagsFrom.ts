import type { configFromFlags } from "../storage/config/configFromFlags";
import type { ParsedArgs } from "../cli";
import { value } from "./value";

export function storageFlagsFrom(args: ParsedArgs): Parameters<typeof configFromFlags>[1] {
  return {
    ...(value(args, "blob-backend") !== undefined ? { backend: value(args, "blob-backend") as string } : {}),
    ...(value(args, "blob-dir") !== undefined ? { directory: value(args, "blob-dir") as string } : {}),
    ...(value(args, "blob-bucket") !== undefined ? { bucket: value(args, "blob-bucket") as string } : {}),
    ...(value(args, "blob-endpoint") !== undefined ? { endpoint: value(args, "blob-endpoint") as string } : {}),
    ...(value(args, "blob-region") !== undefined ? { region: value(args, "blob-region") as string } : {}),
    ...(value(args, "blob-prefix") !== undefined ? { prefix: value(args, "blob-prefix") as string } : {}),
  };
}
