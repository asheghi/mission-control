import { WORK_TREE_LIMITS } from "../../domain/work-tree/WORK_TREE_LIMITS";
import type { ComposeContext } from "../types";

/**
 * The instructions every agent gets. The board's editable template supplies
 * the planning guidance and the body format; everything the server relies on
 * — limits, placement, labels, no tools, the JSON answer — is always appended
 * after it, so a template cannot change the contract. The user's text is
 * fenced and labelled as a description of work to plan from.
 */
export function buildComposePrompt(request: string, context: ComposeContext): string {
  const { template } = context;
  const where = context.parent !== null
    ? `All items will be created under the existing ${context.parent.type} #${String(context.parent.id)} "${context.parent.title}". Top-level items may be any type, including "task".`
    : `Items are created at the top of the backlog. A top-level item must not be a "task"; tasks only appear as children.`;
  const labels = context.labels.length > 0
    ? `Labels that exist on the board (use only these, and only when clearly relevant): ${context.labels.join(", ")}.`
    : "The board has no labels; leave every labels array empty.";
  const bodyFormat = template.bodyFormat.trim() !== ""
    ? ["Write each item's body in Markdown following this format; adapt or drop sections that do not apply:", "<<<FORMAT", template.bodyFormat.trim(), "FORMAT>>>"]
    : ["Write each item's body in Markdown."];
  return [
    template.instructions.trim(),
    "",
    ...bodyFormat,
    "",
    "Rules the board enforces:",
    `- Item types are exactly "feature", "user_story", "bug", or "task"; priority is 0-3; estimate is a whole number of points or null.`,
    `- Create between 1 and ${String(WORK_TREE_LIMITS.maxItems)} items in total, nested at most ${String(WORK_TREE_LIMITS.maxDepth)} levels deep through "children".`,
    `- ${where}`,
    `- ${labels}`,
    "- Do not use any tools, read files, or run commands.",
    "- Answer with a single JSON object and nothing else, of the form:",
    "{\"items\": [{\"title\": \"...\", \"body\": \"...\", \"type\": \"user_story\", \"priority\": 2, \"estimate\": null, \"labels\": [], \"children\": [ ... ]}], \"notes\": \"...\"}",
    "",
    "Request:",
    "<<<",
    request,
    ">>>",
  ].join("\n");
}
