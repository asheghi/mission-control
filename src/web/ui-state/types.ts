export type FilterKey = "status" | "type" | "assignee" | "label" | "q";

export interface ListFilters {
  status: string;
  type: string;
  assignee: string;
  label: string;
  q: string;
}

/** Whatever a timer function returns (a number in browsers, an object in Bun). */
export type TimerHandle = object | number;
export type SetTimer = (fn: () => void, ms: number) => TimerHandle;
export type ClearTimer = (handle: TimerHandle) => void;

/** The part of a DOM element that decides whether it is a text field. */
export interface TypingTarget {
  readonly tagName?: unknown;
}

export interface LiveRefreshOptions {
  refresh: () => void;
  isTyping?: (element: TypingTarget | null | undefined) => boolean;
  activeElement?: () => TypingTarget | null | undefined;
  setTimer?: SetTimer;
  clearTimer?: ClearTimer;
  viewEvent?: () => void;
  connect?: () => void;
  onStateChange?: (connected: boolean) => void;
  refreshDelayMs?: number;
  maxDelayMs?: number;
}

export interface LiveRefreshController {
  start(): boolean;
  isStopped(): boolean;
  sessionId(): number;
  isCurrent(token: number): boolean;
  guard<T extends object>(token: number, handlers?: T): Partial<T>;
  connected(): void;
  viewEvent(): boolean;
  handleBlur(): boolean;
  disconnected(): number | null;
  flushPending(): boolean;
  pendingRefresh(): boolean;
  attempts(): number;
  isConnected(): boolean;
  stop(): void;
}

export interface DebounceOptions<A extends unknown[]> {
  fn: (...args: A) => void;
  delayMs?: number;
  setTimer?: SetTimer;
  clearTimer?: ClearTimer;
}

export interface Debounced<A extends unknown[]> {
  schedule(...args: A): void;
  cancel(): boolean;
  flush(...args: A): boolean;
  isPending(): boolean;
}

export interface SerialQueueOptions<A extends unknown[]> {
  onError?: ((error: unknown, ...args: A) => void) | null;
}

export interface SerialQueue<A extends unknown[]> {
  isBusy(): boolean;
  schedule(...args: A): Promise<void>;
}

/** A registered view; only its nav `href` matters to routing. */
export interface ViewEntry {
  readonly href?: string | undefined;
}
export type ViewMap<V extends ViewEntry> = Readonly<Record<string, V>>;

export interface HashRoute<V extends ViewEntry> {
  name: string | null;
  view: V | undefined;
  params: { id?: number };
}

export interface NavEntry {
  name?: string;
  title?: string;
  href?: string;
  hidden?: boolean;
}

export interface NavState {
  current: number;
  active: boolean[];
}

export interface LiveIndicatorState {
  label: string;
  subtitle: string;
  title: string;
  connection: "connected" | "reconnecting";
  description: string;
}

export interface CardMeta {
  commentCount: number;
  commentText: string;
  commentLabel: string;
  isAgent: boolean;
  agentLabel: string;
}

export interface FilterStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface FilterLocation {
  hash: string;
}

export interface FilterHistory {
  readonly state?: unknown;
  replaceState(state: unknown, title: string, url: string): void;
}

export interface FilterStoreOptions {
  location?: FilterLocation | undefined;
  history?: FilterHistory | undefined;
  storage?: FilterStorage | undefined;
  onChange?: (filters: ListFilters) => void;
}

export interface FilterStore {
  load(): ListFilters;
  set(filters: unknown): ListFilters;
  commit(filters: unknown): ListFilters;
  reset(): ListFilters;
  hasHashQuery(): boolean;
}
