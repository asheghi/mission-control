import type { RequestLogContext } from "../request-log";
import { stateOf } from "./stateOf";

/** Set only after authenticate returned an actor. */
export function setRequestParticipant(context: RequestLogContext, participantId: number): void {
  if (Number.isSafeInteger(participantId) && participantId > 0) {
    stateOf(context).participantId = participantId;
  }
}
