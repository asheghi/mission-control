import type { Page, WaitOptions, ConsoleMessage } from "./types";
import type { CdpConnection } from "./CdpConnection";
import { KEY_CODES } from "./keyCodes";
import { PAGE_HELPERS } from "./pageHelpers";
import { withTimeout } from "./withTimeout";

export class CdpPage implements Page {
  private readonly collected: ConsoleMessage[] = [];
  private initialized = false;
  private closed = false;

  constructor(private readonly connection: CdpConnection, private readonly sessionId: string, private readonly targetId: string) {
    connection.on("Runtime.consoleAPICalled", (params, session) => {
      if (session !== this.sessionId) return;
      const type = params["type"] as string;
      if (type !== "error" && type !== "assert") return;
      const args = Array.isArray(params["args"]) ? params["args"] : [];
      const text = args
        .map((arg) => {
          const record = arg as { value?: unknown; description?: unknown };
          if (record.value !== undefined) return typeof record.value === "string" ? record.value : JSON.stringify(record.value);
          return typeof record.description === "string" ? record.description : "<unprintable>";
        })
        .join(" ");
      this.collected.push({ level: "console", text: text === "" ? `${type} with no message` : text });
    });
    connection.on("Runtime.exceptionThrown", (params, session) => {
      if (session !== this.sessionId) return;
      const details = params["exceptionDetails"] as { text?: string; exception?: { description?: string } } | undefined;
      const text = details?.exception?.description ?? details?.text ?? "uncaught exception";
      this.collected.push({ level: "exception", text });
    });
    connection.on("Log.entryAdded", (params, session) => {
      if (session !== this.sessionId) return;
      const entry = params["entry"] as { level?: string; text?: string; url?: string } | undefined;
      if (entry?.level !== "error") return;
      this.collected.push({ level: "log", text: `${entry.text ?? "log error"}${entry.url === undefined ? "" : ` (${entry.url})`}` });
    });
    connection.on("Network.loadingFailed", (params, session) => {
      if (session !== this.sessionId) return;
      if (params["canceled"] === true) return; // an aborted SSE stream on navigation
      this.collected.push({ level: "network", text: `request failed: ${(params["errorText"] as string | undefined) ?? "unknown"}` });
    });
    connection.on("Network.responseReceived", (params, session) => {
      if (session !== this.sessionId) return;
      const response = params["response"] as { status?: number; url?: string } | undefined;
      const status = response?.status ?? 0;
      if (status < 400) return;
      // A 401/403 on the event stream is how a revoked token is discovered, and
      // the client handles it; everything else is a real failure.
      this.collected.push({ level: "http", text: `HTTP ${status} for ${response?.url ?? "?"}` });
    });
  }

  private async send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const response = await this.connection.call(method, params, this.sessionId);
    if (response.error !== undefined) {
      throw new Error(`${method} failed: ${response.error.message ?? "unknown error"}`);
    }
    return response.result ?? {};
  }

  private async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    // Log and Network are what turn "the page quietly failed" into a test
    // failure: a 404 asset and a console error are otherwise invisible.
    await this.send("Log.enable");
    await this.send("Network.enable");
    await this.send("Page.addScriptToEvaluateOnNewDocument", { source: PAGE_HELPERS });
  }

  async goto(url: string, options: WaitOptions = {}): Promise<void> {
    await this.init();
    const loaded = this.connection.once("Page.loadEventFired", this.sessionId);
    const result = await this.send("Page.navigate", { url });
    // A navigation that only changes the fragment never loads a document, so
    // no load event is coming and waiting for one would time out.
    if (result["loaderId"] === undefined) return;
    await withTimeout(loaded, options.timeoutMs ?? 20_000, `loading ${url}`);
  }

  async url(): Promise<string> {
    return await this.evaluate<string>("location.href");
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const result = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
      // A test that evaluates a promise and never resolves must fail on its own
      // timer rather than hang the whole suite.
      timeout: 15_000,
    });
    const details = result["exceptionDetails"] as { text?: string; exception?: { description?: string } } | undefined;
    if (details !== undefined) {
      throw new Error(`page evaluation failed: ${details.exception?.description ?? details.text ?? "unknown error"}`);
    }
    return (result["result"] as { value?: T } | undefined)?.value as T;
  }

  async waitFor(expression: string, options: WaitOptions = {}): Promise<unknown> {
    const timeoutMs = options.timeoutMs ?? 10_000;
    const intervalMs = options.intervalMs ?? 50;
    const what = options.description ?? expression;
    const deadline = Date.now() + timeoutMs;
    let last: unknown;
    for (;;) {
      last = await this.evaluate(expression);
      if (last) return last;
      if (Date.now() >= deadline) {
        throw new Error(`timed out after ${timeoutMs}ms waiting for ${what} (last value: ${JSON.stringify(last)})`);
      }
      await Bun.sleep(intervalMs);
    }
  }

  text(selector: string): Promise<string | null> {
    return this.evaluate<string | null>(`__wb.text(${JSON.stringify(selector)})`);
  }

  allText(selector: string): Promise<string[]> {
    return this.evaluate<string[]>(`__wb.allText(${JSON.stringify(selector)})`);
  }

  count(selector: string): Promise<number> {
    return this.evaluate<number>(`__wb.count(${JSON.stringify(selector)})`);
  }

  async click(selector: string): Promise<void> {
    await this.evaluate(`__wb.click(${JSON.stringify(selector)})`);
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.evaluate(`__wb.fill(${JSON.stringify(selector)}, ${JSON.stringify(value)})`);
  }

  async select(selector: string, value: string): Promise<void> {
    await this.evaluate(`__wb.select(${JSON.stringify(selector)}, ${JSON.stringify(value)})`);
  }

  async setViewport(width: number, height: number): Promise<void> {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  }

  async screenshot(): Promise<Uint8Array> {
    const result = await this.send("Page.captureScreenshot", { format: "png" });
    return Buffer.from(result["data"] as string, "base64");
  }

  async focus(selector: string): Promise<void> {
    await this.evaluate(`__wb.focus(${JSON.stringify(selector)})`);
  }

  async blur(selector: string): Promise<void> {
    await this.evaluate(`__wb.blur(${JSON.stringify(selector)})`);
  }

  /** Dispatch a real key event to the focused element, the way a keyboard would. */
  async press(selector: string, key: string): Promise<void> {
    const spec = KEY_CODES[key];
    if (spec === undefined) throw new Error(`no key code for ${key}`);
    await this.evaluate(`__wb.focus(${JSON.stringify(selector)})`);
    const base = { key: spec.key, code: spec.code, windowsVirtualKeyCode: spec.keyCode, nativeVirtualKeyCode: spec.keyCode };
    await this.send("Input.dispatchKeyEvent", { type: spec.text === undefined ? "rawKeyDown" : "keyDown", ...base });
    if (spec.text !== undefined) {
      await this.send("Input.dispatchKeyEvent", { type: "char", text: spec.text, ...base });
    }
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  }

  /** Console errors, uncaught exceptions, failed requests, and error responses. */
  problems(): Promise<readonly string[]> {
    return Promise.resolve(this.collected.map((entry) => `${entry.level}: ${entry.text}`));
  }

  async clearStorage(origin?: string): Promise<void> {
    const target = origin ?? (await this.evaluate<string>("location.origin"));
    await this.send("Storage.clearDataForOrigin", { origin: target, storageTypes: "all" });
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.connection.call("Target.closeTarget", { targetId: this.targetId });
  }
}
