export interface LockInfo {
  readonly version: 1;
  readonly kind: "serve" | "restore";
  readonly pid: number;
  readonly dataDir: string;
  readonly startedAt: number;
  readonly hostname?: string;
  readonly port?: number;
  readonly appUrl?: string;
}

export interface HeldLock {
  readonly fd: number;
  info: LockInfo;
}
