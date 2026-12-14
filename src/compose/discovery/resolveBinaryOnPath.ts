import type { BinaryResolver } from "../types";

/**
 * PATH lookup for agent CLIs. A service manager often starts the board with a
 * minimal PATH, so WORKBOARD_AGENT_PATH can name extra directories to search
 * first (same `:`-separated format as PATH).
 */
export const resolveBinaryOnPath: BinaryResolver = (name) => {
  const extra = process.env.WORKBOARD_AGENT_PATH ?? "";
  const base = process.env.PATH ?? "";
  const path = [extra, base].filter((part) => part !== "").join(":");
  return Bun.which(name, { PATH: path });
};
