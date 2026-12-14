import { useRef } from "preact/hooks";
import type { DetailRefs } from "./context";
import type { DetailItem, DetailLabel, DetailParticipant } from "../types";
import type { FieldName, FieldPatch, FieldValue, MutationMark } from "../reconciliation";
import type { SettledBurstQueue } from "../queue";

/** Allocate the shared mutable cells once per mounted view. */
export function useDetailRefs(onAuthenticationFailure: () => void): DetailRefs {
  return {
    mountedRef: useRef(true),
    terminalRef: useRef(false),
    authFailureRef: useRef(onAuthenticationFailure),
    appliedGenerationRef: useRef(0),
    lastAppliedMarkRef: useRef<MutationMark>({ kind: "item", generation: 0 }),
    fetchSequenceRef: useRef(0),
    itemRef: useRef<DetailItem | null>(null),
    participantsRef: useRef<readonly DetailParticipant[]>([]),
    labelsRef: useRef<readonly DetailLabel[]>([]),
    selectedLabelsRef: useRef<readonly string[]>([]),
    titleDraftRef: useRef(""),
    bodyDraftRef: useRef(""),
    titleFocusedRef: useRef(false),
    bodyFocusedRef: useRef(false),
    titleTimerRef: useRef<number | null>(null),
    bodyTimerRef: useRef<number | null>(null),
    deleteConfirmedRef: useRef(false),
    stopWritesRef: useRef<(() => void)[]>([]),
    fieldQueuesRef: useRef(new Map<FieldName, SettledBurstQueue<FieldPatch>>()),
    fieldIntentRef: useRef(new Map<FieldName, FieldValue | undefined>()),
    fieldWriteSeqRef: useRef(new Map<FieldName, number>()),
    labelReconciledRef: useRef(false),
    titleQueueRef: useRef<SettledBurstQueue<string> | null>(null),
    bodyQueueRef: useRef<SettledBurstQueue<string> | null>(null),
    labelQueueRef: useRef<SettledBurstQueue<readonly string[]> | null>(null),
  };
}
