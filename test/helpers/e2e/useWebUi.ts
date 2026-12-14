import { afterAll, afterEach, beforeAll, beforeEach, expect, setDefaultTimeout } from "bun:test";
import { findChromium } from "../browser/findChromium";
import { launchBrowser } from "../browser/launchBrowser";
import type { Browser, Page } from "../browser/types";
import { startSeededBoard } from "./startSeededBoard";
import type { Board } from "./startSeededBoard";

export interface WebUi {
  readonly board: Board;
  readonly browser: Browser;
  readonly page: Page;
  /**
   * Sign in from scratch.
   *
   * The list view persists its filters in local storage, so a filter left by one
   * test would silently change what the next one sees.
   *
   * The wipe happens on `about:blank`, with the origin named explicitly: the app
   * is not running, so nothing can notice the storage disappearing underneath it.
   * Clearing it while a live session is signed in would leave the shell fetching
   * with no token, and its next request would fail the way it should.
   */
  signIn(route?: string): Promise<void>;
  /**
   * Nothing in the page may have logged an error, thrown, failed a request, or
   * received an error response. This is the check that catches a regression the
   * assertions never look at: a 404 asset, a thrown effect, a rejected fetch.
   */
  expectNoProblems(): Promise<void>;
  /** Sign out through the sidebar's account menu (the only sign-out control). */
  signOut(): Promise<void>;
}

/**
 * Register the hooks every web UI suite shares: one seeded board and one
 * browser per file, one page per test. Returns accessors for them.
 */
export function useWebUi(): WebUi {
  let board: Board | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;
  const need = <T,>(value: T | undefined, name: string): T => {
    if (value === undefined) throw new Error(`${name} is not available outside a test`);
    return value;
  };

  // Starting a server, a browser, and a page is not a five-second job on a cold
  // machine, so the hooks run on the same generous default as the tests.
  setDefaultTimeout(60_000);

  // One page per test. It buys isolation that matters for this app in particular:
  // every signed-in page holds a Server-Sent Events connection, and a page that is
  // merely navigated away can keep its sockets alive. Reusing one page for the
  // whole run piles those up until a navigation is waiting on a free connection.
  beforeEach(async () => {
    if (browser !== undefined) page = await browser.newPage();
  });

  afterEach(async () => {
    if (page !== undefined) await page.close();
  });

  beforeAll(async () => {
    // Without a Chromium every test skips itself, so there is nothing to start.
    if (findChromium() === null) return;
    board = await startSeededBoard();
    browser = await launchBrowser();
  });

  afterAll(async () => {
    if (browser !== undefined) await browser.close();
    if (board !== undefined) await board.stop();
  });

  const ui: WebUi = {
    get board() {
      return need(board, "board");
    },
    get browser() {
      return need(browser, "browser");
    },
    get page() {
      return need(page, "page");
    },
    async signIn(route = "#/backlog") {
      const current = need(page, "page");
      const target = need(board, "board");
      await current.goto("about:blank");
      await current.clearStorage(target.baseUrl);
      await current.goto(`${target.baseUrl}/#token=${target.token}${route}`);
    },
    async expectNoProblems() {
      expect(await need(page, "page").problems(), "the page reported problems").toEqual([]);
    },
    async signOut() {
      const current = need(page, "page");
      await current.click("[data-action=account-menu]");
      await current.waitFor(`[...document.querySelectorAll(".ui-popover:popover-open [role=menuitem]")].some((item) => item.textContent.includes("Sign out"))`, {
        description: "the account menu",
      });
      await current.evaluate(`[...document.querySelectorAll(".ui-popover:popover-open [role=menuitem]")].find((item) => item.textContent.includes("Sign out")).click()`);
    },
  };
  return ui;
}
