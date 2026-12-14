import { useCallback, useState } from "preact/hooks";
import { DETAIL_LABEL_LIMIT_NOTICE } from "../constants/DETAIL_LABEL_LIMIT_NOTICE";
import { LABEL_NAME_MAX_LENGTH } from "../constants/LABEL_NAME_MAX_LENGTH";
import { LABEL_SET_MAX } from "../constants/LABEL_SET_MAX";
import { checkLabelAdd } from "../helpers/checkLabelAdd";
import { normalizeLabelName } from "../helpers/normalizeLabelName";
import { normalizeLabelSet } from "../helpers/normalizeLabelSet";
import type { DetailContext } from "./context";
import { useLabelQueue } from "./useLabelQueue";

/** Label chips: optimistic selection, validation, and the queued write behind it. */
export function useDetailLabels(ctx: DetailContext) {
  const { refs, notices, server } = ctx;
  const { labelQueueRef, selectedLabelsRef, mountedRef, terminalRef } = refs;
  const { setNotice, setLabelNotice } = notices;
  const { publishSelectedLabels } = server;
  const [labelDraft, setLabelDraft] = useState("");
  const [labelsBusy, setLabelsBusy] = useState(false);
  useLabelQueue(ctx);

  const applyLabelNames = useCallback((names: readonly string[]): void => {
    const next = normalizeLabelSet(names);
    publishSelectedLabels(next);
    void labelQueueRef.current?.schedule(next)
      .catch(() => undefined)
      .finally(() => { if (mountedRef.current && !terminalRef.current) setLabelsBusy(labelQueueRef.current?.isBusy() ?? false); });
    setLabelsBusy(true);
  }, [labelQueueRef, mountedRef, publishSelectedLabels, terminalRef]);

  const addLabel = useCallback((raw: string): void => {
    const check = checkLabelAdd(raw, selectedLabelsRef.current);
    if (!check.ok) {
      setNotice(check.reason, "error");
      return;
    }
    setLabelDraft("");
    applyLabelNames([...selectedLabelsRef.current, check.name]);
  }, [applyLabelNames, selectedLabelsRef, setNotice]);

  const removeLabel = useCallback((name: string): void => {
    setLabelNotice("");
    applyLabelNames(selectedLabelsRef.current.filter((candidate) => candidate !== name));
  }, [applyLabelNames, selectedLabelsRef, setLabelNotice]);

  /** Replace the whole label set, as the multi-select label picker does. */
  const setLabelNames = useCallback((names: readonly string[]): void => {
    if (names.some((name) => normalizeLabelName(name) === null)) {
      setNotice(`Label names must be 1-${LABEL_NAME_MAX_LENGTH} characters.`, "error");
      return;
    }
    if (normalizeLabelSet(names).length < new Set(names).size || names.length > LABEL_SET_MAX) {
      setNotice(DETAIL_LABEL_LIMIT_NOTICE, "error");
      return;
    }
    setLabelNotice("");
    applyLabelNames(names);
  }, [applyLabelNames, setLabelNotice, setNotice]);

  return { labelDraft, labelsBusy, setLabelDraft, addLabel, removeLabel, setLabelNames };
}
