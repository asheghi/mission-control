import type { SeedItem } from "../seed-data";

export const SEED_CHORE_ITEMS: readonly SeedItem[] = [
  // --- Routine chores ---------------------------------------------------------
  //
  // Volume on purpose: a board with 60+ items is what makes the list's
  // pagination, the backlog's row count, and a screenshot of a busy board look
  // like the real thing. These are children because a task always has a parent.
  {
    key: "chores",
    title: "Routine maintenance chores",
    type: "feature",
    status: "todo",
    priority: 3,
    assignee: "ren",
    labels: ["tech-debt"],
    body: "The small recurring work that never deserves its own planning session.",
    children: [
      { key: "chore-1", title: "Prune unused feature flags", status: "done", assignee: "codex", labels: ["tech-debt"] },
      { key: "chore-2", title: "Re-run the contract suite against the released SDK", status: "done", assignee: "claude", labels: ["tech-debt"] },
      { key: "chore-3", title: "Refresh the screenshot in the README", status: "done", assignee: "ren", labels: ["docs", "tech-debt"] },
      { key: "chore-4", title: "Delete dead CSS rules left by the legacy frontend", status: "done", assignee: "ada", labels: ["ui", "tech-debt"] },
      { key: "chore-5", title: "Check the WAL file growth on a long-running board", status: "todo", assignee: "dsh", labels: ["infra", "tech-debt"] },
      { key: "chore-6", title: "Audit the request log for oversized fields", status: "todo", assignee: "dsh", labels: ["tech-debt"] },
      { key: "chore-7", title: "Replace the hard-coded status order in two places", status: "todo", assignee: "codex", labels: ["tech-debt"] },
      { key: "chore-8", title: "Add a smoke test for the login redirect", status: "todo", assignee: "codex", labels: ["tech-debt"] },
      { key: "chore-9", title: "Verify keyboard focus order in the detail panels", status: "todo", assignee: "ada", labels: ["ui", "tech-debt"] },
      { key: "chore-10", title: "Trim the seed dataset comments", status: "todo", assignee: "ren", labels: ["tech-debt"] },
      { key: "chore-11", title: "Check the label palette contrast in dark mode", status: "todo", assignee: "ada", labels: ["ui", "tech-debt"] },
      { key: "chore-12", title: "Document the data directory layout for operators", status: "todo", assignee: "ren", labels: ["docs", "tech-debt"] },
      { key: "chore-13", title: "Measure cold start on the compiled binary", status: "todo", assignee: "claude", labels: ["perf", "tech-debt"] },
      { key: "chore-14", title: "Cache the participant roster in the list view", status: "todo", assignee: "codex", labels: ["perf", "tech-debt"] },
      { key: "chore-15", title: "Review error copy for plain language", status: "todo", assignee: "ada", labels: ["ui", "tech-debt"] },
      { key: "chore-16", title: "Add a 404 route that keeps the shell", status: "todo", assignee: "ada", labels: ["ui", "tech-debt"] },
      { key: "chore-17", title: "Verify the doctor checks on a fresh directory", status: "todo", assignee: "dsh", labels: ["tech-debt"] },
      { key: "chore-18", title: "Re-read the API boundary notes", status: "todo", assignee: "claude", labels: ["docs", "tech-debt"] },
      { key: "chore-19", title: "Archive the spike fixtures", status: "todo", assignee: "ren", labels: ["tech-debt"] },
      { key: "chore-20", title: "Rotate the development tokens before release", status: "todo", assignee: "dsh", labels: ["security", "tech-debt"] },
    ],
  },
];
