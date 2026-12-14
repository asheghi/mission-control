import type { SeedRelationship } from "../seed-data";

export const SEED_RELATIONSHIPS: readonly SeedRelationship[] = [
  { from: "order-bug", name: "duplicate_of", to: "backlog-view" },
  { from: "mention-bug", name: "related", to: "mcp-tools" },
  { from: "heartbeat-feature", name: "related", to: "live-updates" },
  { from: "tz-bug", name: "predecessor", to: "export-markdown" },
  { from: "palette-story", name: "related", to: "list-view" },
];
