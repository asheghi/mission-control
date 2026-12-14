import { directoryStore } from "./directoryStore";
import { getMe } from "../../api/getMe";
import { listLabels } from "../../api/listLabels";
import { listParticipants } from "../../api/listParticipants";
import type { LabelSummary, Participant } from "../types";

export function refreshDirectory(): Promise<void> {
  const request = Promise.all([getMe(), listParticipants(), listLabels()]).then(
    ([me, participants, labels]) => {
      if (directoryStore.inflight !== request) return;
      directoryStore.publish({
        me: me.data as Participant,
        participants: participants.data as Participant[],
        labels: labels.data as LabelSummary[],
        loaded: true,
      });
    },
    () => {
      // A failed refresh keeps the last good snapshot; the view that needed it
      // surfaces its own error, and the next event retries.
    },
  );
  directoryStore.inflight = request;
  return request;
}
