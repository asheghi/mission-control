// A minimal Chrome DevTools Protocol client, written against Bun's built-in
// WebSocket. It exists so the web UI's end-to-end tests can drive a real
// browser — real rendering, real events, real fetch — without adding a browser
// automation dependency to a project that deliberately has three.
//
// What it deliberately is not: a test runner. There is no assertion language
// here, no auto-waiting selector engine, and no retries beyond one bounded
// poll. A test that fails says what it saw; that is the whole contract.
//
// The suite skips itself when no Chromium binary is present, so this file is

export interface BrowserOptions {
  readonly executablePath?: string;
  /** How long to wait for the browser to announce its debugging port. */
  readonly launchTimeoutMs?: number;
}

export interface Browser {
  newPage(): Promise<Page>;
  readonly version: string;
  close(): Promise<void>;
}

export interface PendingCall {
  readonly resolve: (value: CdpResponse) => void;
  readonly method: string;
}

export interface CdpResponse {
  readonly id?: number;
  readonly method?: string;
  readonly params?: Record<string, unknown>;
  readonly result?: Record<string, unknown>;
  readonly error?: { readonly message?: string };
  readonly sessionId?: string;
}

export interface ConsoleMessage {
  readonly level: string;
  readonly text: string;
}

export interface WaitOptions {
  readonly timeoutMs?: number;
  readonly intervalMs?: number;
  /** What was being waited for; used in the timeout message. */
  readonly description?: string;
}

export interface Page {
  goto(url: string, options?: WaitOptions): Promise<void>;
  /** The page's current URL, fragment included. */
  url(): Promise<string>;
  /** Evaluate an expression in the page and return its value. */
  evaluate<T = unknown>(expression: string): Promise<T>;
  /** Poll `expression` until it returns something truthy. */
  waitFor(expression: string, options?: WaitOptions): Promise<unknown>;
  text(selector: string): Promise<string | null>;
  allText(selector: string): Promise<string[]>;
  count(selector: string): Promise<number>;
  click(selector: string): Promise<void>;
  fill(selector: string, value: string): Promise<void>;
  select(selector: string, value: string): Promise<void>;
  setViewport(width: number, height: number): Promise<void>;
  screenshot(): Promise<Uint8Array>;
  focus(selector: string): Promise<void>;
  blur(selector: string): Promise<void>;
  press(selector: string, key: string): Promise<void>;
  /**
   * Wipe the origin's storage through the browser rather than through the page.
   * Clearing it from inside the running app races that app's own boot: the shell
   * may already have decided it is signed in and then send a request with no
   * token, which the server rightly refuses.
   */
  clearStorage(origin?: string): Promise<void>;
  /** Console errors, uncaught exceptions, failed requests, and 4xx/5xx responses. */
  problems(): Promise<readonly string[]>;
  close(): Promise<void>;
}
