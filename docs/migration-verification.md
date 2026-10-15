# Frontend migration verification

Implementation baseline: `0dec254`, plus the migration verification changes in this working tree.

## Automated evidence

- `bun run typecheck`: PASS.
- `bun run build`: PASS; produces the self-contained compiled executable after rebuilding embedded assets.
- `bun test`: 752 pass, 8 skip, 0 fail across 760 tests. The skipped cases are optional S3 backend conformance tests, not browser or compiled-binary tests.
- `WORKBOARD_VISUAL_REVIEW_DIR=.tmp/migration-review bun run test:e2e:web`: 18 pass, 0 fail. Real Chromium drives the freshly compiled binary on disposable seeded data.
- The compiled-binary test executes from a clean temporary directory and verifies embedded assets, REST, MCP, authentication, and former legacy asset URLs returning 404.
- Static integration tests verify component-only registration, absence of legacy rendering/bridge code, one API import path, one SSE owner, semantic tokens, MIME/cache behavior, and same-origin embedded assets.

## Added regression coverage

The visual matrix now includes All work alongside Backlog, Board, My work, and Detail, at desktop and mobile sizes in light and dark themes. Every capture asserts no document-level horizontal overflow and exactly one active navigation entry. Routing effects and loading states settle before capture.

The browser suite now establishes an event stream, ends it, returns 401 or 403 on reconnection, and verifies sign-in is restored, the credential is cleared, and reconnection stops. Non-event requests still reach the disposable server.

The CLI canonical-directory test now asserts the exit status returned by `child.exited`, rather than reading `child.exitCode`, which can lag promise resolution in Bun. This addresses an observed full-suite shutdown assertion race without weakening the expected zero exit status.

## Visual review

VERDICT: PASS. All 20 screenshots were inspected across the five views, both sizes, and both themes. No blocking overlap, clipped actionable content, or visible contrast/layout failure was found in the captured viewports. Mobile filters, navigation, and cards fit; desktop tables, columns, and forms remain readable. This is a visual viewport review, not a measured contrast certification. Keyboard interactions, mutations, dialogs, and focus behavior are covered separately by the browser suite.

## Scope decisions

All feature rendering is Preact TSX. Tested JavaScript transport/state helpers remain intentionally; they are not the removed legacy rendering path. Native semantic controls and shared CSS remain preferable to speculative wrapper components. These decisions are recorded in the modernization specification.

No durable user board was changed. Screenshot files and test logs live under gitignored `.tmp/`; no credentials are included in this report.
