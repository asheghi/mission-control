import type { WorkStatus } from "../../../../domain/types";
import type { BoardFocusRequest, BoardFocusTarget, BoardItem } from "../types";

export interface MoveIntent {
  status: WorkStatus;
  focusTarget: BoardFocusTarget | undefined;
}

export interface StatusQueue {
  running: boolean;
  queued: MoveIntent | null;
}

/**
 * Everything the board's sub-hooks share: refs that outlive renders, the
 * state setters, and the small helpers built on them. All members are stable
 * across renders, so sub-hooks may list them as effect/callback dependencies.
 */
export interface BoardCore {
  mountedRef: { current: boolean };
  terminalRef: { current: boolean };
  fetchGenerationRef: { current: number };
  canonicalRef: { current: readonly BoardItem[] };
  overlaysRef: { current: Map<number, WorkStatus> };
  queuesRef: { current: Map<number, StatusQueue> };
  quickAddRef: { current: Set<WorkStatus> };
  loadedRef: { current: boolean };
  /** How many done items the board asks for; "Show more" raises it. */
  doneWantedRef: { current: number };
  setLoading: (value: boolean) => void;
  setError: (value: string) => void;
  setNotice: (value: string) => void;
  setMoreDone: (value: boolean) => void;
  setMovingItems: (value: ReadonlySet<number>) => void;
  setQuickAddBusy: (value: ReadonlySet<WorkStatus>) => void;
  isActive: () => boolean;
  setCanonicalItems: (items: readonly BoardItem[]) => void;
  setOverlay: (id: number, status: WorkStatus | null) => void;
  publishMovingItems: () => void;
  requestFocus: (id: number, target: BoardFocusTarget | undefined, force: boolean, status: WorkStatus) => void;
  terminalAuthentication: (caught: unknown) => boolean;
}

export type RefreshBoard = (preserveMessage?: boolean) => Promise<boolean>;
export type UpdateAcceptedItem = (id: number, status: WorkStatus, response: unknown) => boolean;

export interface BoardCoreState {
  core: BoardCore;
  canonical: readonly BoardItem[];
  overlays: ReadonlyMap<number, WorkStatus>;
  movingItems: ReadonlySet<number>;
  quickAddBusy: ReadonlySet<WorkStatus>;
  loading: boolean;
  error: string;
  notice: string;
  focusRequest: BoardFocusRequest | null;
  moreDone: boolean;
}
