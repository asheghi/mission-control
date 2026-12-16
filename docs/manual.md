# Workboard User Manual

A practical, task-by-task guide to using Agent Workboard — from an empty
directory to a shared board where humans and AI agents work side by side.

Everything here is based on the shipped implementation (CLI `src/cli.ts`,
MCP `src/mcp/tools.ts`, REST `src/api/*`, web UI `src/web/*`).

---

## Table of contents

1. [Concepts](#1-concepts)
2. [Install & build](#2-install--build)
3. [Getting started: your first board](#3-getting-started-your-first-board)
4. [The human loop (Web UI)](#4-the-human-loop-web-ui)
5. [The terminal loop (CLI)](#5-the-terminal-loop-cli)
6. [The agent loop (MCP)](#6-the-agent-loop-mcp)
7. [REST API & live events](#7-rest-api--live-events)
8. [Accounts, tokens & who did what](#8-accounts-tokens--who-did-what)
9. [Operations: serve, backup, restore, doctor](#9-operations-serve-backup-restore-doctor)
10. [Gotchas & FAQ](#10-gotchas--faq)

---

## 1. Concepts

### Participants

Everyone on the board is a **participant** with a `kind`:

| Kind   | Uses                    |
|--------|-------------------------|
| `human` | Web UI (and CLI)       |
| `agent` | MCP tools (Codex, Claude Code, Hermes, …) |

Data-wise an agent is just another row — assignment, @mentions, comments,
and history work identically for both kinds.

### Work items

Each item has a title, a markdown body, a **type** (`feature`, `user_story`,
`bug`, or `task`), a **status**, a **priority** (0–3, default 2; lower = more
urgent), an optional assignee, optional labels, an optional **due date**
(a calendar day, `YYYY-MM-DD`) and an optional **estimate** (relative size in
points, 0–999). An item can have a
**parent** (a task must always have one; any type may parent any other) and
non-hierarchical **relationships** to other items (`related`, `predecessor`,
`successor`, `duplicate`, `duplicate_of`). Unfinished siblings sit in an
ordered **backlog** position. Comments thread under the item, and every field
change is recorded in the item's history.

```
todo → doing → done
         └──→ blocked
```

### Identity: how "who did this" is decided

- **Web/REST:** from the presented session/API token — never request data.
- **CLI & stdio MCP:** from the process owner's environment — the
  `--as <participant>` flag or `WORKBOARD_USER` env var, default `local`.
  If no such participant exists yet, one is **created automatically**
  (kind `agent`). So `workboard --as mallory add "X"` makes you `mallory`
  on your first command.

---

## 2. Install & build

Requirements: [Bun](https://bun.sh) 1.4.0.

```bash
bun install          # fetch dependencies (MCP SDK + zod)
bun run build        # single binary → dist/workboard
```

The binary embeds the server, web UI, CLI, and MCP adapter. You can also
run from source with `bun run dev` (watch mode).

Every command accepts a data directory via `--dir <path>` (alias `--data`)
or the `WORKBOARD_DATA_DIR` env var; the default is `./workboard-data`.
The database is one SQLite file, created and migrated on demand — an
explicit `init` is optional but recommended. Opening a data directory also
creates a `.gitignore` for its runtime database, locks, generated storage configuration, and default attachment
blobs. Existing `.gitignore` files are left unchanged.

---

## 3. Getting started: your first board

```bash
./workboard init                       # data dir + DB + an 'admin' human participant;
                                       # prints that participant's access token once
./workboard serve --port 8765          # Web UI + REST + MCP, prints a sign-in link with
                                       # a self-issued session token
```

Sign in by opening the printed `#token=` link — no extra commands needed.
`init --admin <name>` chooses the default human's name; `init --hide-token`
and `serve --hide-token` suppress token output. Everything below goes
into more detail.

Want a board with content in it rather than an empty one? Add development
data (see §5, **seed**):

```bash
workboard init
workboard seed                 # ~68 items, 5 participants, labels, comments
workboard serve --port 8765
```

---

## 4. The human loop (Web UI)

Serve the app (§9), then open the URL in a browser. The UI is a sidebar app
built on a shadcn/ui-style design system (light and dark themes).

- **Global** — **New item** (`C`) opens a full create dialog: title,
  description, type, status, priority, assignee, labels, due date, and
  estimate, with "Create more" for rapid entry. **Search** (`Ctrl/⌘ K` or `/`)
  opens the command palette: find items by text or `#id`, jump to any view,
  manage labels, toggle the theme. `G` then `B`/`K`/`L`/`M`/`I` jumps to
  Backlog, Board, All work, My work, or Insights; `?` lists every shortcut.
- **Compose with AI** (`A`, the sidebar, or the palette) — describe work in
  plain language (a feature, a bug report, meeting notes) and an AI agent CLI
  installed on the *server* drafts one or more work items, nested as features →
  stories → tasks when the request is large. Pick the **agent** (Claude Code,
  Codex, or OpenCode — whichever are on the server's PATH), the **model** it
  offers, and the **reasoning** level that model supports; the choice is
  remembered. The draft opens for review: edit titles, types, priorities, and
  descriptions, drop labels, and deselect items (a deselected item drops its
  sub-items). Nothing is written until **Create**, which adds the whole tree in
  one all-or-nothing step. A row's menu and an item's header offer **Compose
  sub-items with AI** to draft under that item. **Edit prompt template** (a
  link in the same dialog) changes, for the whole board, the agent's
  *instructions* (how it picks types, splits work, titles and prioritises) and
  the *work item body format* (a Markdown outline every description follows,
  e.g. "## Problem / ## Definition of done"). The template is stored in the
  board's database, so it survives restarts and backups; **Reset to default**
  returns a field to the built-in text. The JSON answer format, size limits,
  labels, and "use no tools" rule are always added by the server and cannot
  be edited away. See §9 for how the agents run.
- **Backlog** — the ordered, nested backlog. Drag rows (or use a row's menu)
  to reorder, indent, and outdent; change status, priority, and assignee in
  place; add sub-items from the row menu.
- **Board** — one column per status. **Drag & drop** cards between columns, or
  move a focused card with the keyboard. Quick filters narrow the board by
  text, assignee, type, and label.
- **All work** — a filterable table (status, type, assignee, label, overdue,
  free text; filters live in the URL so a view can be bookmarked). Edit
  properties inline, select rows for **bulk edits** (status, priority,
  assignee, type, due date, estimate, add/remove labels — applied atomically),
  and **Export CSV** of the current filter.
- **My work** — items assigned to you or mentioning you, grouped by status.
- **Insights** — open/blocked/overdue counts, points open vs done, weekly
  created-vs-closed throughput, status/type/priority/label breakdowns,
  per-assignee workload, overdue and due-soon lists, and recent activity.
- **Item detail** — title and markdown description, sub-items with progress,
  links (relationships), attachments, and an activity feed of comments and
  history. A properties panel edits status, priority, type, assignee, labels,
  due date, and estimate. You can edit or delete your own comments.
- **Labels** — the sidebar's Labels dialog creates, renames, recolours, and
  deletes labels (a delete is recorded in each affected item's history).
- **Live updates** — the open page subscribes to `/api/events` (SSE) and
  updates itself when anyone (human or agent, over any transport) changes
  something. No refresh needed; keep it open on a secondary screen.

A typical human session: create an item titled "Fix login race", write a
markdown body with acceptance criteria, assign it to `@claude` (an agent
participant), watch it move on the board, and read the agent's completion
comment when it lands.

---

## 5. The terminal loop (CLI)

All commands share the global options below.

### Global options (usable before or after the command)

| Flag / env | Meaning |
|---|---|
| `--dir <path>`, `--data`, `WORKBOARD_DATA_DIR` | Which board to touch |
| `--as <name>` / `WORKBOARD_USER` | Which participant performs the action (auto-creates; default `local`) |
| `--json` | Machine-readable JSON output (every command) |
| `--version`, `-v` | Print version |

### Command reference

**init** — create the data directory, DB schema, and a default human
participant named `admin` (override with `--admin <name>`). On first init it
also issues that participant's access token and prints it once with a
"Store this token now" warning (`--json` includes it as `token`);
`--hide-token` suppresses only the printing — the token still exists and is
never stored in plaintext anywhere. Re-running init is a no-op and prints
nothing sensitive.

```bash
workboard init
workboard init --admin bahman
workboard init --hide-token
```

**add** — create an item.

```bash
workboard add "Fix login race" \
  --body "Steps to reproduce..." \
  --priority 1 \
  --labels bug,auth \
  --assignee claude \
  --due 2026-12-20 \
  --estimate 3
```

- `--assignee` takes a participant name, a numeric participant id, or
  `unassigned`.
- `--labels a,b` creates missing labels on the fly with a palette color
  (the REST API requires labels to exist first — the CLI is forgiving).

**list** — query the board.

```bash
workboard list --status doing --assignee claude --label bug --q "login"
```

- Filters: `--status todo|doing|blocked|done`, `--assignee <name|id|unassigned>`,
  `--label <name>`, `--q <text>`, `--due-before <YYYY-MM-DD>` (unfinished
  items due before that day — pass today for "overdue"), `--priority 0,1`,
  `--due-from`/`--due-to <YYYY-MM-DD>` (inclusive, any status),
  `--limit <1-100>`. `--status` also takes a comma list (`todo,doing`).
- Sort: `--sort <field>` or `--sort -<field>` for descending — `updated`
  (default `-updated`), `created`, `due`, `priority`, `title`, `status`,
  `type`, `estimate`, `assignee`, `id`.
- Paginate: the footer prints `— next page: --cursor <cursor>`; pass that
  value back via `--cursor`.

**view** — one item with comments and field history.

```bash
workboard view 12
```

**update** — patch any combination of fields; only those you pass change.

```bash
workboard update 12 --status doing
workboard update 12 --priority 0 --assignee me
workboard update 12 --type task --parent 7
workboard update 12 --detach             # clear the parent (tasks need one)
workboard update 12 --unassign          # clear the assignee
workboard update 12 --labels bug,p1     # replaces the label set
workboard update 12 --due 2026-12-20 --estimate 5
workboard update 12 --due none --estimate none   # clear both
```

**comment** — add a comment; `@name` mentions notify participants.

```bash
workboard comment 12 "Deployed the fix in 4f2e — @me please verify"
```

**relationship** — non-hierarchical links between items.

```bash
workboard relationship add 12 predecessor 14
workboard relationship remove 12 3
workboard relationship list 12
```

- Names: `related`, `predecessor`, `successor`, `duplicate`, `duplicate_of`.
  Parent/child hierarchy is not a relationship; set it on update.

**reorder** — move an item within sibling backlog order.

```bash
workboard reorder 12 --parent 4 --before 15
workboard reorder 12 --parent 4          # append to the end of #4's children
workboard reorder 12 --parent root       # rejected for tasks
```

**participant** — list, add with `--name <name> --kind human|agent`, or
rename with `participant rename <name> --name <new>` (name comparisons are
case-insensitive; renaming to an existing name is rejected with a clear
conflict error).

```bash
workboard participant
workboard participant add --name codex --kind agent
workboard participant rename bahman --name lead
```

**token** — issue/revoke API tokens (see §8):

```bash
workboard token create --participant claude --name codex-agent
workboard token revoke --id 3
```

**seed** — fill an **empty** board with development data: participants
(humans and agents), labels, a hierarchy of features, stories, bugs and
tasks across every status, comments with @mentions, and relationships.
It is for development and demos, not for a real board.

```bash
workboard seed                 # an empty board; refuses otherwise
workboard seed --reset         # replace the work items on any board
workboard --json seed          # summary + the id of every seeded item
bun run seed -- --dir ./scratch   # same thing, pointed somewhere disposable
```

- **Refuses a board that already has work** unless `--reset` is passed, so a
  mistyped `--dir` cannot quietly append demo items to a real board.
- `--reset` deletes the work-item graph only (items, comments, mentions,
  item labels, history, links). Participants, labels, and API tokens survive,
  so it does not sign you out.
- The data is fixed and deterministic — no randomness, no dates — so the
  same seed always produces the same board.
- Everything is written through the normal service layer, so a seeded board
  obeys the same rules as real work (a task always has a parent, labels
  exist before use, a done item is closed).

**backup / restore / doctor** — see §9.

### Machine-readable output

Any command with `--json` prints a single JSON line suitable for piping:

```bash
workboard --json list --status doing | jq '.items[].title'
workboard --json add "New item" | jq '.item.id'    # capture the id
```

---

## 6. The agent loop (MCP)

Agents get the same board through nine MCP tools. The actor is derived from
the presented credential/context — never from tool arguments — so an agent
cannot act as someone else.

### Two connection modes

**stdio** — one agent, one board, no HTTP. Point the agent's MCP client at:

```bash
workboard mcp --dir /srv/board --as claude
```

(`--as` sets ownership; without it the CLI warns on *stderr* and attributes
work to `local`. All server chatter goes to stderr so stdout stays clean
for JSON-RPC.)

**HTTP** — many agents through the shared server. Issue each agent a token
(§8) and have it call `http://<host>:<port>/mcp` with
`Authorization: Bearer <token>`. The endpoint is **stateless Streamable
HTTP**: each request stands alone, so it survives restarts and reconnects
without session state.

### The fourteen tools

| Tool | What it does |
|---|---|
| `my_work` | The agent's queue: items assigned to or mentioning it, open items first, then most recently updated. Supports `limit` (1–100) and `cursor`. |
| `list_work` | Filter the board: `type` (`feature|user_story|bug|task`), `status`, `priority` (array of 0–3), `assignee` (name, numeric id, or `"unassigned"`), `label`, `q` (title/body text, or `#id`), `dueBefore` (YYYY-MM-DD; unfinished items due before it), `dueFrom`/`dueTo` (inclusive, any status), `hasDueDate`, `createdAfter`/`createdBefore` and `updatedAfter`/`updatedBefore` (ISO-8601 instants, after inclusive, before exclusive), `sort`, `limit`, `cursor`. Unknown assignee names return an empty result, not an error. |
| `get_work` | One item by numeric `id`, including parent, children, relationships, comments, and history. |
| `create_work` | `title` (required, ≤120 chars), optional `type`, `body` (≤10 000), `priority` 0–3, `assigneeId` (participant id or null), `parentId`, `labels` (array of names — must exist), `dueDate` (YYYY-MM-DD), `estimate` (0–999 points). A `task` requires `parentId`. |
| `update_work` | Partial patch by `id`, including `type` and `parentId`; only provided fields change; `assigneeId: null` unassigns; `parentId: null` moves to root (rejected for tasks); `labels` replaces the whole set; `dueDate`/`estimate` set or (with `null`) clear. |
| `comment` | Add `body` to item `id`; `@name` mentions surface the item in the mentioned participant's `my_work`. |
| `add_work_relationship` | Add a non-hierarchical relationship relative to `id`: `related`, `predecessor`, `successor`, `duplicate`, or `duplicate_of`. |
| `remove_work_relationship` | Remove one relationship by its id from the selected item. |
| `reorder_work` | Move an item within sibling backlog order: `parentId` (null = root), optional `beforeId` (null = append). Tasks cannot move to root. |
| `list_attachments` | Images and videos attached to item `id`: id, filename, `mediaType`, `sizeBytes`, `contentPath`. Fetch bytes from `contentPath` over REST. |
| `get_attachment` | One attachment's metadata by `id`. The stored object key is never returned. |
| `view_attachment` | Return a raster image (png/jpeg/webp/gif, ≤4 MiB) as an image block a model can see. Video and larger images are refused with a pointer to `contentPath`. |
| `attach_file` | Attach one image or video to item `id` from base64 `contentBase64`. Capped at 4 MiB because the payload is JSON; larger media uses `POST /api/items/<id>/attachments`. `mediaType` is verified against the bytes. |
| `delete_attachment` | Delete attachment `id` and its stored bytes. |

### The loop, concretely

1. Agent calls `my_work` → reads the queue.
2. Picks an item, `update_work { id, status: "doing" }`.
3. Does the work; when done, `comment { id, body: "What I did, @human who asked" }`.
4. `update_work { id, status: "done" }`.

The same flow in reverse (agent creates an item and @mentions a human)
works identically. Humans see all of it live in the Web UI.

---

## 7. REST API & live events

Useful for scripts and integrations. All under the serve command's port.
Authenticated routes accept `Authorization: Bearer <token>` (a synced MCP
HTTP request can also authenticate without carrying tokens through tools —
the credential binds the actor).

| Method & path | Purpose |
|---|---|
| `GET /api/health` | Liveness |
| `GET /api/items` | List. Filters: `type`, `status`, `priority` (each accepts a comma list, e.g. `status=todo,doing`), `assignee`, `label`, `q` (title/body text; `42` or `#42` also matches item 42), `dueBefore`, `dueFrom`, `dueTo`, `hasDueDate=true\|false`, `createdAfter`, `createdBefore`, `updatedAfter`, `updatedBefore`. `sort` is one of `updated`, `created`, `due`, `priority`, `title`, `status`, `type`, `estimate`, `assignee`, `id`, with a `-` prefix for descending (default `-updated`; items without a due date, estimate, or assignee sort last). Paginate with `limit` + `cursor`; a cursor is only valid for the sort that issued it. |
| `GET /api/backlog` | All unfinished items in backlog order — uncapped, unpaginated |
| `POST /api/items` | Create |
| `GET /api/items/:id` | Detail with parent, children, relationships, comments + history |
| `PATCH /api/items/:id` | Partial update (incl. `dueDate`, `estimate`; `null` clears) |
| `POST /api/items/tree` | Create a tree of new items in one transaction: `{"parentId": id\|null, "items": [{title, type, body?, priority?, estimate?, labels?, children?}]}` — ≤50 items, ≤3 levels |
| `GET /api/compose/agents` | Agent CLIs found on the server, with models and reasoning levels (`?refresh=1` rescans). People only |
| `GET /api/compose/template`, `PUT /api/compose/template` | Read or change the board-wide compose template: `{"instructions"?, "bodyFormat"?}` — a string saves a field, `null` resets it to the default. People only |
| `POST /api/compose` | Draft items with an agent: `{"agent", "model", "effort"?, "prompt", "parentId"?}` → a proposed tree; writes nothing. People only; `502 AGENT_FAILED` when the agent fails |
| `POST /api/items/bulk` | One atomic patch over up to 200 items: `{"ids": [..], "patch": {status, priority, assigneeId, type, dueDate, estimate, addLabels, removeLabels}}` |
| `DELETE /api/items/:id` | Remove |
| `POST /api/items/:id/relationships` | Add a relationship (`related`, `predecessor`, `successor`, `duplicate`, `duplicate_of`) |
| `DELETE /api/items/:id/relationships/:relationshipId` | Remove a relationship |
| `POST /api/items/:id/reorder` | Move within sibling backlog order |
| `POST /api/items/:id/comments` | Comment |
| `PATCH /api/comments/:id`, `DELETE /api/comments/:id` | Edit/delete a comment (author only) |
| `GET /api/me` | The participant your token belongs to |
| `GET /api/me/work` | Your own queue (like `my_work`) |
| `GET /api/insights?today=YYYY-MM-DD` | Board aggregates: counts by status/type/priority/assignee/label, overdue and due-soon items, 8-week throughput, recent activity |
| `GET /api/labels`, `POST /api/labels` | List/create labels |
| `PATCH /api/labels/:id`, `DELETE /api/labels/:id` | Rename/recolour or delete a label |
| `GET /api/participants`, `POST /api/participants` | List/create participants |
| `PATCH /api/participants/:id` | Rename a participant (`{"name": "new"}`) |
| `GET /api/events` | SSE stream of changes (drives the live Web UI) |
| `POST /mcp` | MCP over Streamable HTTP |

Every mutation is attributed to the authenticated actor and recorded in the
item's history; a single request's writes share one timestamp.

---

## 8. Accounts, tokens & who did what

**Participants** live in the DB; add them via CLI
(`participant add --name <n> --kind human|agent`), rename them with
`participant rename <name> --name <new>`, or manage via REST
(`POST /api/participants`, `PATCH /api/participants/:id`). The default
human participant created by `workboard init` is `admin` unless renamed.

**API tokens** authenticate HTTP callers (the web UI also has an
authenticated session flow). Token lifecycle:

```bash
workboard token create --participant claude --name codex-agent
# prints the plaintext once, to stdout; a warning to stderr:
#   "Store this token now; it is not shown again."
workboard token revoke --id 3
```

- `init` (first init) prints the `admin` token the same way, and `serve`
  prints a sign-in link with a self-issued `serve-session` token that is
  revoked when serve exits.
- A token is bound to one participant; whichever token (or session) the
  caller presents becomes the actor.
- Revoking makes it fail immediately (`revoked_at` is set; reuse gives an
  auth error).
- Tokens are stored hashed — losing the plaintext means revoking and
  reissuing, never recovering it.

**Attribution** — comments, updates, history entries, and labels carry the
acting participant's name, whatever transport they used.

---

## 9. Operations: serve, backup, restore, doctor

```bash
workboard serve [--host 127.0.0.1] [--port 8765]
workboard seed [--reset]
workboard backup [--output file]
workboard restore [--input backup.db] [--force]
workboard doctor [--host <host>] [--port <port>]
```

- **serve — composing with AI**: the Web UI's Compose dialog runs `claude`,
  `codex`, or `opencode` on the server, as the server's user, with its login
  and config. Each run happens in a fresh empty temp directory and is kept
  from acting: Claude Code gets no tools and no MCP servers (`--tools ""`);
  Codex runs in its read-only sandbox (it can read files, but not change them
  or reach the network); OpenCode runs a dedicated agent with shell, edits,
  web access, and subagents denied, and reads outside the directory refused.
  A run times out after five minutes and is cancelled if the browser goes
  away. Only `human` participants can start one. A service manager's minimal
  PATH may hide the CLIs: list extra directories in `WORKBOARD_AGENT_PATH`.
  Turn the feature off with `serve --no-compose` or `WORKBOARD_COMPOSE=off`.
- **serve**: binds loopback by default (`--host`/`--port`, or
  `WORKBOARD_PORT`). It takes an exclusive OS-managed `flock` in the data
  directory (Linux/macOS); another `serve` on the same board is refused.
  `workboard.pid` stores JSON metadata: PID, canonical data directory, start
  time, hostname, actual bound port, and server URL (without credentials).
  Ownership is released automatically on exit, crash, or reboot; leftover JSON
  does not block restart, even if its PID is reused. Lock files remain on disk
  as stable inodes and must never be deleted while in use. Companion `.gate`
  files serialize brief discovery probes with claims, so an idle probe cannot
  reject a valid startup. Gate acquisition times out after one second and fails
  closed if a probe is suspended or stalled, rather than hanging indefinitely.
  Linux supports glibc and musl libc. Serve and restore
  pin the canonical data directory before locking and use it for database and
  blob operations, even if a directory symlink is later retargeted. Dead or malformed
  old bare-PID markers are upgraded automatically, but live legacy PIDs are
  protected: stop old-version servers before upgrading, and do not mix old
  and new versions against one board. The banner prints a
  `Web UI: http://<host>:<port>/#token=<token>` sign-in link using a
  self-issued `serve-session` token (bound to the `admin` human participant,
  falling back to the first human, then the first participant) that is
  revoked when serve exits. `--token <plaintext>` / `WORKBOARD_TOKEN` supply
  your own token instead; `--hide-token` prints the plain URL only.
- **backup**: a consistent snapshot of the SQLite database
  (default output path derived from the data dir + timestamp).
- **restore**: refuses to overwrite an existing database without `--force`.
  With `--force` it refuses to clobber a **running** `serve` (checks the
  OS lock) — restore while the server runs corrupts the DB, so this is
  guarded. Stop serve first, or pick a fresh directory. Restore also holds an
  exclusive OS lock in `workboard.restore.lock`, released automatically if the
  restore process exits or crashes; concurrent serve/restore startup is refused.
- **doctor**: health checks for data dir, SQLite integrity, schema state,
  foreign keys, row counts, and whether the port is answerable — prints one
  `[ok]/[FAIL]` line per check and exits non-zero when unhealthy. Schedule
  it in cron/CI as your health probe.

Upgrade path: migrate with schema migrations applied idempotently on any
command; a `backup` before upgrading is the cheap safety net.

---

## 10. Gotchas & FAQ

**Q: `workboard --as <name> add …` printed something about creating a participant?**
It auto-created a participant for you (kind `agent`). If that name was
meant for a human, that's fine — the kind is informational, not enforced.
If the name was a typo, you can see it with `participant` and work under
the right one instead.

**Q: My work shows up as "local".**
You didn't pass `--as` or set `WORKBOARD_USER`.

**Q: Where's my data?**
One SQLite file (`workboard.sqlite`) plus WAL files inside the data directory
(default `./workboard-data`; override with `--dir`/`WORKBOARD_DATA_DIR`).

**Q: I just want to look at the UI with something on it.**
`workboard seed` in a throwaway data directory (`--dir ./.scratch`) and open
the board. Never against a directory you care about: `--reset` deletes
existing work items.

**Q: Why does `restore --force` fail?**
A `serve` process is running against that directory. Stop it, restore,
restart. That guard prevents corrupting a live database.

**Q: Do MCP stdio and HTTP see the same board?**
Yes — both are front-ends to the same SQLite-backed service layer; the
board is the same through Web, CLI, REST, MCP-HTTP, and MCP-stdio.

**Q: Two people edited the same item simultaneously.**
Every change is recorded as history, and updates are field-level patches,
so a comment plus a status change coexist. Frequent edits of the *same*
field become history entries — the last write wins, and the history trail
shows who changed what and when.

**Q: Is the web UI authenticated?**
The server binds to loopback by default. For the web UI in a multi-user
setting, expose it on the network and use per-participant tokens/sessions
(§8); the API layer authenticates every request before any service call.
