/** Query-string values: empty, null and undefined are dropped by `withQuery`. */
export type QueryParams = Readonly<Record<string, string | number | boolean | null | undefined>>;

/** The stable success envelope. `data` is the payload; callers narrow it. */
export interface ApiEnvelope {
  readonly data: unknown;
}

export interface ApiRequestOptions extends Omit<RequestInit, "body" | "headers"> {
  readonly headers?: Readonly<Record<string, string>>;
  /** Plain values are sent as JSON; `FormData` is passed through untouched. */
  readonly body?: unknown;
}

/** The fields of the server's stable `{ error: ... }` envelope, when present. */
export interface ApiErrorBody {
  readonly code?: unknown;
  readonly message?: unknown;
  readonly details?: unknown;
}

export interface UploadProgress {
  readonly loaded: number;
  readonly total: number;
}

export interface UploadOptions {
  readonly signal?: AbortSignal | undefined;
  readonly onProgress?: ((progress: UploadProgress) => void) | undefined;
}

export interface SseEvent {
  readonly event: string;
  readonly data: string;
  readonly payload?: unknown;
  readonly raw: string;
}

export interface EventStreamHandlers {
  onEvent?: (event: SseEvent) => void;
  onComment?: (raw: string) => void;
  onClose?: () => void;
  onError?: (error: unknown) => void;
}

export interface EventStreamHandle {
  close(): void;
}
