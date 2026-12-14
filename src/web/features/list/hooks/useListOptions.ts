import { useEffect } from "preact/hooks";
import { listLabels } from "../../../api/listLabels";
import { listParticipants } from "../../../api/listParticipants";
import { labelsFromResponse } from "../data/labelsFromResponse";
import { participantsFromResponse } from "../data/participantsFromResponse";
import { LIST_ERRORS } from "./LIST_ERRORS";
import type { ListCore, ScheduleRefresh } from "./types";

/**
 * Load the assignee and label options once, drop any restored filter that
 * names something that no longer exists, then run the first page load.
 */
export function useListOptions(core: ListCore, scheduleRefresh: ScheduleRefresh): void {
  const { active, failAuthentication, store, filtersRef, setParticipants, setLabels, setNotice, setFilters } = core;
  useEffect(() => {
    void (async () => {
      const [participantResult, labelResult] = await Promise.allSettled([listParticipants(), listLabels()]);
      if (!active()) return;
      if (participantResult.status === "rejected" && failAuthentication(participantResult.reason)) return;
      if (labelResult.status === "rejected" && failAuthentication(labelResult.reason)) return;

      const nextParticipants = participantResult.status === "fulfilled"
        ? participantsFromResponse(participantResult.value)
        : null;
      const nextLabels = labelResult.status === "fulfilled" ? labelsFromResponse(labelResult.value) : null;
      setParticipants(nextParticipants ?? []);
      setLabels(nextLabels ?? []);
      if (nextParticipants === null || nextLabels === null) setNotice(LIST_ERRORS.filter);

      let nextFilters = filtersRef.current;
      const assigneeValid = nextParticipants === null
        || nextFilters.assignee === ""
        || nextFilters.assignee === "unassigned"
        || nextParticipants.some((participant) => String(participant.id) === nextFilters.assignee);
      const labelValid = nextLabels === null
        || nextFilters.label === ""
        || nextLabels.some((label) => label.name === nextFilters.label);
      if (!assigneeValid || !labelValid) {
        nextFilters = store.set({
          ...nextFilters,
          assignee: assigneeValid ? nextFilters.assignee : "",
          label: labelValid ? nextFilters.label : "",
        });
        filtersRef.current = nextFilters;
        setFilters(nextFilters);
      }
      scheduleRefresh(true, false);
    })();
  }, [active, failAuthentication, scheduleRefresh, store, filtersRef, setParticipants, setLabels, setNotice, setFilters]);
}
