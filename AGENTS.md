# AGENTS.md

Instructions for AI agents working in this repository. The README describes the
product; the full usage guide is [docs/manual.md](docs/manual.md). This file
covers what an agent needs to run the board, navigate the code, and verify
changes.

README and docs/manual.md are synced with the work-item model (types,
hierarchy, relationships, ordered backlog) as of 2026-09-26. PLAN.md is a
historical record: its "V1 decisions" pin a six-tool surface that has since
grown to nine. When docs and code disagree, the code under `src/` and this
file are the source of truth.

## Runtime

- Bun-only project, pinned to Bun 1.4.0 (`packageManager` and `engines` in
  `package.json`).
- In sandboxed shells `bun` is usually not on PATH. It is installed at
  `~/.bun/bin/bun`. Prefix commands with:
  `export PATH="$HOME/.bun/bin:$PATH"`.

## Run the dev server

```bash
bun run dev:board
```

- Runs `build:web` first (regenerates `.generated/web-assets.ts`), then
  `scripts/dev.ts`.
- `scripts/dev.ts` is idempotent: `init` migrations, ensures participant `dev`,
  creates a `dev-bootstrap` token, prints a ready-to-open login URL, then
  serves in the foreground.
- Endpoints on the default port:
  - Web UI: `http://127.0.0.1:8765/`
  - Health: `http://127.0.0.1:8765/api/health`
  - MCP: `http://127.0.0.1:8765/mcp`
- Port comes from `--port` or `WORKBOARD_PORT`, default 8765.
- The data dir defaults to the current directory: `workboard.sqlite`
  (plus `-shm`/`-wal`) and `workboard.pid`, all gitignored. Move it with
  `--dir <path>`.
- Before serving, check for a live or stale server with
  `ss -ltnp | grep 8765`. A server already bound to 8765 makes the new bind
  fail with `EADDRINUSE`. `workboard.pid` contains JSON server metadata;
  its OS-managed `flock` (Linux/macOS), not the recorded PID, determines whether
  the board is in use. Crashes/reboots release ownership automatically. The
  file persists as a stable inode: never delete an active lock file. Dead
  legacy bare-PID markers are upgraded automatically; stop old-version servers
  before upgrading (live legacy PIDs are conservatively protected).
- `bun run dev:board -- --seed` fills the board with development data first
  (see "Development seed" below).

`bun run dev:link` is the companion for when the server is already running: it
prints a fresh `dev-bootstrap` login link for the running board and exits;
with nothing serving it hands off to `dev:board` (same flags). It only prints
a link after the server on that port accepts a token minted from the data
directory and returns a valid participant envelope. Anonymous success and
redirects are refused; a live serve lock with a silent port, or a listener that
refuses the token, fails with a diagnostic instead. This is a local development
sanity check, not authentication of a hostile server. Flags are the same as
`dev:board`'s; dev scripts require a fixed port in 1–65535 (not port 0).

## Tokens

- Sign-in uses a token in the URL fragment (`/#token=wb_...`). The browser
  adopts it into storage and strips it from the address bar
  (`consumeTokenFromHash` in `src/web/api/consumeTokenFromHash.ts`).
- A token is a live credential scoped to one participant. Never paste a token
  link into chats, issues, screenshots, or commits.
- Tokens persist in the SQLite file, so a server restart keeps existing links
  valid. Each `dev:board` run issues a fresh `dev-bootstrap` token without
  revoking older ones. Revoke explicitly:
  `bun run workboard -- --data <dir> token revoke --id <id>`.

## Use the board as an agent

- MCP endpoint `http://127.0.0.1:8765/mcp` — stateless Streamable HTTP, auth
  via `Authorization: Bearer <token>`. Or stdio: `bun run workboard -- mcp
  --as <name>` (stdout is JSON-RPC; chatter goes to stderr).
- **Fourteen tools**: `my_work`, `list_work`,
  `get_work`, `create_work`, `update_work`, `comment`,
  `add_work_relationship`, `remove_work_relationship`, `reorder_work`,
  `list_attachments`, `get_attachment`, `view_attachment`, `attach_file`,
  `delete_attachment`.
- REST and CLI cover the same operations (docs/manual.md §5 and §7).
- Actor comes from the presented credential, never arguments: a token for
  HTTP, `--as <name>` / `WORKBOARD_USER` for CLI and stdio MCP (default
  `local`, auto-created with kind `agent`). Without `--as`, work is attributed
  to `local`.
- MCP tool schemas cap title ≤120 / body ≤10 000, stricter than the domain
  caps (≤256 / ≤100 000) that REST and CLI go through.
- `attach_file` carries base64 and is capped at 4 MiB; larger media and video
  belong on `POST /api/items/<id>/attachments`. `view_attachment` returns a
  raster image up to 4 MiB as an MCP image block and refuses video.

## The work-item model

What every transport shares. The zod schemas in `src/domain/validation.ts`
are the contract — when in doubt, read them.

- Status `todo | doing | blocked | done`; priority 0–3 (lower = more urgent).
- Optional `dueDate` (calendar date `YYYY-MM-DD`, compared as text, never as
  an instant) and `estimate` (integer points 0–999); `null` clears either.
- `POST /api/items/bulk` applies one patch to ≤200 items in one transaction
  (all or nothing); labels are `addLabels`/`removeLabels` deltas there.
- Comments can be edited/deleted by their author only (`PATCH`/`DELETE
  /api/comments/:id`, 403 otherwise); labels can be renamed/recoloured/deleted.
- `GET /api/insights` is a pure read model over items/history (no caching).
- Type `feature | user_story | bug | task` (lowercase snake-case). A task
  must always have a parent: create/update reject `task` without `parentId`,
  and reorder refuses to move a task to root. Any type may parent any other
  type.
- Hierarchy is the structural `parentId` link, not a relationship row.
  Non-hierarchical relationships are expressed relative to one item:
  `related | predecessor | successor | duplicate | duplicate_of`.
- Backlog order is `(parent_id, backlog_position, id)` over unfinished items
  (todo/doing/blocked). `GET /api/backlog` returns one uncapped, unpaginated
  envelope of all unfinished items — deliberately never limited; an item cap
  would silently truncate a real backlog.
- CLI syntax: `relationship add <id> <name> <target-id>`,
  `relationship remove <id> <relationship-id>`, `relationship list <id>`,
  `reorder <id> --parent <id|root> [--before <id|end>]`.

## Development seed

`workboard seed` (also `bun run seed`) fills an **empty** board with a fixed
dataset: five participants, eight labels, ~68 items nested three deep across
every status, type, and priority, comments with @mentions, and relationships.
It exists so a developer, a screenshot, and a browser test all look at the
same board.

- `src/dev/seed-data.ts` is the dataset (data only); `src/dev/seed.ts` is the
  seeder. The seeder writes through `WorkboardService`, never through
  repositories, so a seeded board obeys the same invariants as real work.
- It is deterministic — no clock, no randomness, no environment reads. The
  only variation between two seeded boards is the `created_at` the service
  stamps.
- It refuses a board that already has items unless `--reset` is passed, and
  `--reset` clears only the work-item graph: participants, labels, and tokens
  survive.
- Never point it at `~/.local/share/workboard` or any board with real work.
  `test/e2e/web-ui-*.test.ts` (via `test/helpers/e2e/startSeededBoard.ts`) use it to build its fixture board in a temp dir.

## Data directories: know which board you touch

- The database file is always `workboard.sqlite`, plus a `workboard.pid`
  lock file, both inside the data directory.
- The bare CLI (`bun run workboard …`) defaults to `./workboard-data/`;
  `bun run dev:board` overrides that to the repo root. A root board and a
  `workboard-data/` board can therefore exist side by side — they do in this
  checkout.
- Always pass `--data <dir>` / `--dir <dir>` explicitly and match the
  directory of the server you are testing against, or you may read or mutate
  the wrong board.
- The production board is separate again: `dist/workboard serve --dir
  ~/.local/share/workboard` under the systemd user unit `workboard.service`,
  reached by DSH through a preset MCP client with a token from the Host env
  (`WORKBOARD_MCP_TOKEN`). Setup, rotation, and troubleshooting:
  docs/integration/dsh-setup.md. Never print or commit those tokens.

## Repository layout

Strict TypeScript: `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`;
TSX compiles via `jsxImportSource: preact`, with `noUnusedLocals`/`Parameters`,
`noImplicitReturns`, `noFallthroughCasesInSwitch`. ESLint (`eslint.config.ts`:
typescript-eslint `strictTypeChecked`) applies to the whole repo, including
tests and scripts. House rules it enforces:

- **One runtime export per module** (`local/max-exports`, in
  `scripts/lint/max-exports.ts`). Type-only exports are free; barrels count.
  Name the file after its export and group related files in a folder; a
  module's types live in a sibling `types.ts` (or the old `<module>.ts`).
- Files ≤300 lines, functions ≤120 lines (blank lines and comments excluded;
  the function cap is off in `test/`).
- No `any`, no unsafe-*, no `!` assertions, no unused code, no floating
  promises. Do not add `eslint-disable` to get around a rule.

There is no CI (no `.github/`) — `bun run typecheck`, `bun run lint`, and
`bun test` are the only automated gates (`bun run check` runs the first two),
so run them before calling work done.

- `src/domain/` — pure logic: zod schemas, types, status transitions,
  validation, mention extraction. No DB or I/O here.
- `src/app/` — `WorkboardService`: the one service layer that REST, MCP, and
  the CLI all call; item-query mapping, DTOs, event fan-out.
- `src/db/` — `bun:sqlite` (WAL, `foreign_keys=ON`, `busy_timeout=5000`).
  `repositories/` per aggregate; `migrations/NNN_*.sql` numbered, statically
  imported, applied idempotently on any command (`PRAGMA user_version`).
- `src/api/` — HTTP router, REST endpoints, SSE `/api/events`, stateless MCP
  HTTP adapter, auth middleware.
- `src/compose/` — "Compose with AI": discovers local agent CLIs
  (`claude`, `codex`, `opencode`) and their models/reasoning levels, runs one
  headless with no tools in a temp dir, and normalizes its JSON answer into a
  draft tree (`ComposeService`; the process runner and PATH lookup are
  injectable, so tests never spawn a real agent). Routes in `src/api/compose/`;
  the reviewed draft is created through `WorkboardService.createItemTree`
  (`POST /api/items/tree`, one transaction). UI in `src/web/features/compose/`.
  The editable prompt template (instructions + body format) is stored in the
  `board_settings` key/value table (migration 006; a missing row means the
  default in `src/domain/compose-template/`); `buildComposePrompt` always
  appends the fixed contract (limits, labels, placement, no tools, JSON).
- `src/auth/`, `src/mcp/` (stdio + the fourteen tools), `src/cli.ts` (all CLI
  commands), `src/maintenance/` (backup, serve PID lock), `src/observability/`
  (logger, request log, diagnostics), `src/dev/` (the development seed —
  its only caller in `src/` is `src/cli.ts`, which exposes it as the `seed`
  command).
- `src/web/` — Preact TSX UI. `main.tsx` is the single browser entry;
  `features/` per view (backlog, board, list, mine, detail, insights), each
  with its own `view.css`; `ui/` is the design system — a Preact port of
  shadcn/ui (Button, Badge, Card, Dialog, Popover, DropdownMenu, Command,
  Toast, …) plus the shared work-item pickers in `ui/work.tsx`; `lib/` holds
  shared client state (`directory.ts`: me/participants/labels, `bus.ts`:
  open the create dialog or palette from anywhere, `dates.ts`);
  `shell/` is the sidebar layout, command palette, create dialog, and label
  manager; `design-system/tokens.css` defines the shadcn OKLCH tokens
  (`--background`, `--primary`, …) with the older `--wb-*` names kept as
  aliases; a few plain `.js` modules (`api.js`, `ui-state.js`,
  `public-errors.js`) bundle alongside TSX. `scripts/build-web.ts` regenerates
  `.generated/web-assets.ts` (generated, gitignored, never edit) and asserts
  exactly one JS + one CSS output; the server bakes that file in, so a
  rebuilt bundle is served only after the server restarts.
- `test/` — `unit/`, `integration/` (REST, CLI, db, auth, the seed),
  `contract/` (real `@modelcontextprotocol/sdk` clients over HTTP and stdio),
  `e2e/` (the compiled binary, and the web UI in a real browser), plus
  `helpers/` and `fixtures/`.
- `test/helpers/browser.ts` — a ~500-line Chrome DevTools Protocol client
  written on Bun's global `WebSocket`: launch, navigate, evaluate, poll,
  click/type/select, real key events, and a `problems()` collector (console
  errors, uncaught exceptions, failed requests, 4xx/5xx). It exists so the
  browser tests need no new dependency; the project has three on purpose.
- Docs: `docs/manual.md` (usage guide), `docs/verification.md` (acceptance
  matrix executed at a past HEAD), `docs/plans/` (implementation plans,
  historical), `docs/integration/` (DSH deployment).

## Verify your changes

```bash
bun run typecheck    # build:web first, then tsc --noEmit
bun run lint         # ESLint over the whole repo (zero errors expected)
bun test             # build:web first, then the whole suite (596 tests)
bun run build        # compile dist/workboard (single binary)
bun run test:e2e     # only meaningful after build; skips silently otherwise
bun run test:e2e:web # the browser suite alone (build:web, no compile needed)
```

- `test/e2e` exercises the compiled binary from a clean directory and skips
  automatically when `dist/workboard` is missing — a green e2e result with no
  freshly built binary proves nothing.
- `dist/workboard` can be the binary a local systemd unit serves. To test
  without replacing it, build elsewhere (`bun build ./src/entry.ts --compile
  --outfile <dir>/workboard`) and set `WORKBOARD_E2E_BINARY=<dir>/workboard`;
  for the browser suite `WORKBOARD_E2E_BINARY=source` runs `src/entry.ts`.
- No system Chromium? Playwright's bundled one works:
  `WORKBOARD_CHROME=~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`.
- Every `build:web` rewrites `.generated/web-assets.ts`, and the e2e suite
  asserts on the served bytes — rerun the build after UI edits.

### The web UI e2e suite

`test/e2e/web-ui-*.test.ts` (shell, views, detail, attachments) drive a real Chromium against a real server: it
seeds a temp board, starts `dist/workboard` when it is built and
`src/entry.ts` otherwise, signs in through a `#token=` link, and then exercises
sign-in, the backlog (expand/collapse, quick add), the board (moving a card
between columns), the list (filters, search, pagination), the detail view
(rename, comment with a mention, history), the live event feed, and sign-out.
Every test ends by asserting the page reported no console error, failed
request, or error response.

- It **skips itself** when no Chromium is present. `WORKBOARD_CHROME` points
  at a binary; otherwise `/usr/bin/chromium`, `/usr/bin/chromium-browser`, and
  the Google Chrome paths are tried.
- One page per test (`beforeEach`/`afterEach`). This is not tidiness: each
  signed-in page holds a long-lived `/api/events` connection, and reusing one
  page for the whole run piles those connections up until a navigation waits
  on a free one. That failure looks like a hung page, not a leak.
- The test clears browser storage with CDP `Storage.clearDataForOrigin` while
  the page is on `about:blank`. Clearing it from inside a live app races the
  shell's own boot and produces a 401 the app correctly refuses.
- The server's stderr is drained for the whole run, not just until its banner
  is read: it carries a line per request, and an undrained pipe fills up and
  then blocks the server, which reads as a hung test.

## Verify UI changes without a desktop browser

The Chrome DevTools MCP can fail with
`Protocol error (Target.setDiscoverTargets): Target closed` when its browser
died. Working fallback from a sandbox (`chromium` lives at `/usr/bin/chromium`):

```bash
chromium --headless=new --disable-gpu --no-sandbox \
  --user-data-dir=.tmp/mcshot/profile \
  --window-size=1440,900 --virtual-time-budget=9000 \
  --screenshot=.tmp/mcshot/mc.png \
  'http://127.0.0.1:8765/#token=<token>#/backlog'
```

A successful render shows the signed-in Backlog page with a green Live
indicator. Data persists across restarts in `workboard.sqlite`.

The shell is branded MissionControl: a sidebar with Backlog (`#/backlog`),
Board (`#/board`), All work (`#/list`), My work (`#/mine`), and Insights
(`#/insights`), plus item detail (`#/item/<id>`). `Ctrl/⌘ K` opens the
command palette, `C` the create dialog, `?` the shortcut list.

### Keep the browser alive and control it

The one-shot screenshot command exits immediately, so nothing stays to connect
to. Add `--remote-debugging-port` and keep chromium running; it then speaks the
Chrome DevTools Protocol on `127.0.0.1:9222`:

```bash
chromium --headless=new --disable-gpu --no-sandbox \
  --remote-debugging-port=9222 \
  --user-data-dir=.tmp/mcshot/profile-cdp 'about:blank'
```

- Inspect the endpoint: `curl http://127.0.0.1:9222/json/version`.
- Drive it from any later shell with Playwright:
  `chromium.connectOverCDP("http://127.0.0.1:9222")`. Playwright is installed
  under the mise `npm-playwright` tool (version dir, then
  `node_modules/.mise/playwright@<ver>/node_modules`); point `NODE_PATH` there.
- Verified 2026-09-26: sign in once with a fragment token; later connections
  open the plain URL already signed in (storage adopted in the profile), can
  click through tabs, evaluate JS, and take screenshots. `browser.close()` on a
  CDP connection detaches without killing chromium.
- The session's chrome-devtools MCP launches its own Chrome and cannot attach
  to this instance; Playwright over CDP is the reliable path.

### Closed UI feedback loop

Web assets are baked into the server: `src/web/static-assets.ts` statically
imports `.generated/web-assets`, so a rebuilt bundle is only served after the
server restarts. For iterating on the UI, serve under `bun --watch` instead of
`dev:board`, so every asset rebuild restarts the server automatically:

```bash
bun --watch src/entry.ts serve --data <repo-root> --host 127.0.0.1 --port 8765
```

The loop, verified end to end on 2026-09-26 with a marked edit that appeared
after rebuild and was then reverted:

1. Edit UI source under `src/web/`.
2. `bun run build:web` (regenerates `.generated/web-assets.ts`; `bun --watch`
   restarts the server on the change).
3. Reconnect over CDP, disable cache (`Network.setCacheDisabled` via a CDP
   session), reload the page, and verify: assert text or row counts, capture
   `page.on("console")` errors and failed requests, interact, screenshot.
