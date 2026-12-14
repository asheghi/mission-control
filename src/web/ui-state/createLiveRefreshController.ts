import { defaultClearTimer } from "./defaultClearTimer";
import { defaultSetTimer } from "./defaultSetTimer";
import { isActivelyTyping } from "./isActivelyTyping";
import { reconnectDelayMs } from "./reconnectDelayMs";
import { RECONNECT_BASE_MS } from "./RECONNECT_BASE_MS";
import { RECONNECT_MAX_MS } from "./RECONNECT_MAX_MS";
import type { ClearTimer, LiveRefreshController, LiveRefreshOptions, SetTimer, TimerHandle, TypingTarget } from "./types";

// Mutable controller state plus the resolved options, shared by the helpers
// below so each stays small. Not exported: callers only see the controller.
interface Context {
  readonly refresh: () => void;
  readonly isTyping: (element: TypingTarget | null | undefined) => boolean;
  readonly activeElement: () => TypingTarget | null | undefined;
  readonly setTimer: SetTimer;
  readonly clearTimer: ClearTimer;
  readonly viewEvent: () => void;
  readonly connect: () => void;
  readonly onStateChange: (connected: boolean) => void;
  readonly refreshDelayMs: number;
  readonly maxDelayMs: number;
  attempt: number;
  refreshTimer: TimerHandle | null;
  reconnectTimer: TimerHandle | null;
  pendingRefresh: boolean;
  connected: boolean;
  stopped: boolean;
  // Bumped by every start()/stop(), so callbacks captured against an older
  // generation are recognisably stale.
  session: number;
}

function clearRefreshTimer(ctx: Context): void {
  if (ctx.refreshTimer !== null) {
    ctx.clearTimer(ctx.refreshTimer);
    ctx.refreshTimer = null;
  }
}

function clearReconnectTimer(ctx: Context): void {
  if (ctx.reconnectTimer !== null) {
    ctx.clearTimer(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }
}

/** True when `token` still identifies the active subscription. */
function isCurrent(ctx: Context, token: number): boolean {
  return !ctx.stopped && token === ctx.session;
}

/**
 * Wrap callbacks so anything arriving from a superseded generation is
 * dropped: a stale `onClose`/`onError` must not null out a newer stream or
 * flip the indicator offline while it is actually live.
 */
function guard<T extends object>(ctx: Context, token: number, handlers?: T): Partial<T> {
  const wrapped: Record<string, unknown> = {};
  for (const [name, handler] of Object.entries(handlers ?? {})) {
    if (typeof handler !== "function") continue;
    wrapped[name] = (...args: unknown[]): unknown => {
      if (!isCurrent(ctx, token)) return undefined;
      return (handler as (...a: unknown[]) => unknown)(...args);
    };
  }
  return wrapped as Partial<T>;
}

// State changes are announced once per transition, so a flapping feed does
// not thrash the indicator with duplicate notifications.
function setConnected(ctx: Context, next: boolean): void {
  if (ctx.stopped) return;
  if (ctx.connected === next) return;
  ctx.connected = next;
  ctx.onStateChange(next);
}

function flush(ctx: Context): boolean {
  if (!ctx.pendingRefresh) return false;
  ctx.pendingRefresh = false;
  clearRefreshTimer(ctx);
  ctx.refresh();
  return true;
}

function viewEvent(ctx: Context): boolean {
  if (ctx.stopped) return false;
  ctx.viewEvent();
  if (ctx.isTyping(ctx.activeElement())) {
    ctx.pendingRefresh = true; // completed on blur, never silently dropped
    return true;
  }
  clearRefreshTimer(ctx);
  ctx.refreshTimer = ctx.setTimer(() => {
    ctx.refreshTimer = null;
    if (ctx.stopped) return;
    ctx.refresh();
  }, ctx.refreshDelayMs);
  return false;
}

function disconnected(ctx: Context): number | null {
  if (ctx.stopped) return null;
  setConnected(ctx, false);
  ctx.attempt += 1;
  const delay = reconnectDelayMs(ctx.attempt, RECONNECT_BASE_MS, ctx.maxDelayMs);
  clearReconnectTimer(ctx);
  ctx.reconnectTimer = ctx.setTimer(() => {
    ctx.reconnectTimer = null;
    if (!ctx.stopped) ctx.connect();
  }, delay);
  return delay;
}

function start(ctx: Context): boolean {
  if (!ctx.stopped) return false;
  ctx.stopped = false;
  ctx.session += 1;
  ctx.attempt = 0;
  ctx.pendingRefresh = false;
  clearRefreshTimer(ctx);
  clearReconnectTimer(ctx);
  return true;
}

function stop(ctx: Context): void {
  ctx.stopped = true;
  ctx.session += 1; // invalidate every outstanding callback token
  ctx.pendingRefresh = false;
  clearRefreshTimer(ctx);
  clearReconnectTimer(ctx);
  ctx.connected = false;
}

/**
 * Refresh scheduler for live (SSE) updates.
 *
 * A refresh requested while the user is typing is *deferred*, never dropped:
 * the first blur after focus leaves a field performs it if nothing else already
 * did. A dropped stream reconnects with capped exponential backoff.
 *
 * Lifecycle: `stop()` makes the controller inert — no pending refresh, no
 * reconnect, no further state transitions — but it is NOT permanent. `start()`
 * re-arms the same controller for a later session, so signing in after an
 * unauthenticated first render (or after a sign-out) resumes live updates
 * instead of leaving them dead for the rest of the page's life.
 *
 * Identity: `sessionId()` returns the current subscription generation. Pass it
 * (or use `guard()`) when wiring stream callbacks so a late callback from a
 * stream that has already been replaced cannot disturb its successor.
 */
export function createLiveRefreshController(options: LiveRefreshOptions): LiveRefreshController {
  const ctx: Context = {
    refresh: options.refresh,
    isTyping: options.isTyping ?? isActivelyTyping,
    activeElement: options.activeElement ?? defaultActiveElement,
    setTimer: options.setTimer ?? defaultSetTimer,
    clearTimer: options.clearTimer ?? defaultClearTimer,
    viewEvent: options.viewEvent ?? (() => undefined),
    connect: options.connect ?? (() => undefined),
    onStateChange: options.onStateChange ?? (() => undefined),
    refreshDelayMs: options.refreshDelayMs ?? 250,
    maxDelayMs: options.maxDelayMs ?? RECONNECT_MAX_MS,
    attempt: 0,
    refreshTimer: null,
    reconnectTimer: null,
    pendingRefresh: false,
    connected: false,
    stopped: false,
    session: 0,
  };

  return {
    start: () => start(ctx),
    isStopped: () => ctx.stopped,
    sessionId: () => ctx.session,
    isCurrent: (token) => isCurrent(ctx, token),
    guard: (token, handlers) => guard(ctx, token, handlers),
    connected() {
      if (ctx.stopped) return;
      ctx.attempt = 0;
      clearReconnectTimer(ctx);
      setConnected(ctx, true);
    },
    viewEvent: () => viewEvent(ctx),
    handleBlur: () => !ctx.stopped && !ctx.isTyping(ctx.activeElement()) && flush(ctx),
    disconnected: () => disconnected(ctx),
    flushPending: () => !ctx.stopped && flush(ctx),
    pendingRefresh: () => ctx.pendingRefresh,
    attempts: () => ctx.attempt,
    isConnected: () => ctx.connected,
    stop: () => stop(ctx),
  };
}

// Browser default, resolved lazily inside the body (never at module scope) so
// importing this module outside a page cannot throw.
function defaultActiveElement(): TypingTarget | null {
  try {
    return typeof document !== "undefined" ? document.activeElement : null;
  } catch {
    return null;
  }
}
