import type { ComposeTemplate } from "./types";

// The built-in template. Only guidance lives here: the answer's JSON format,
// size limits, labels, and placement are always added by the server, so an
// edited template can change how the agent plans but not break parsing.
export const DEFAULT_COMPOSE_TEMPLATE: ComposeTemplate = {
  instructions: [
    "You are planning work for a software team's work-item board. Turn the request into well-scoped work items.",
    "",
    "Item types: \"feature\" (a larger capability, usually split into stories), \"user_story\" (user-visible value, sized to finish in days), \"bug\" (something broken), \"task\" (a concrete technical step under a story or feature).",
    "Nest items with \"children\" when the request is large: features hold user stories, stories hold tasks. A small request is one item with no children. Prefer fewer, meaningful items over many trivial ones.",
    "Titles are short and imperative. Leave a body empty for self-explanatory tasks.",
    "Priority: 0 urgent, 1 high, 2 normal (default), 3 low. Estimate is optional relative size in points (1, 2, 3, 5, 8, 13), or null.",
  ].join("\n"),
  bodyFormat: [
    "One or two sentences of context: who needs this and why.",
    "",
    "**Acceptance criteria**",
    "- [ ] An observable outcome",
    "- [ ] Another observable outcome",
  ].join("\n"),
};
