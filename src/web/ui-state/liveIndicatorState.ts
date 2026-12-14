import type { LiveIndicatorState } from "./types";

/**
 * The indicator's presentation facts. A status is never colour alone: the
 * element carries visible text ("Live" / "Offline · reconnecting") plus an
 * accessible description, so a screen reader (or a greyscale display) is told
 * the same thing the colour is.
 *
 * The label itself has to change, not just the subtitle: narrow layouts hide
 * the subtitle, which left the dot's colour as the only difference between a
 * connected and a dropped feed on a phone.
 */
export function liveIndicatorState(connected: boolean): LiveIndicatorState {
  return connected
    ? {
        label: "Live",
        subtitle: "",
        title: "Live updates connected",
        connection: "connected",
        description: "Live updates connected",
      }
    : {
        label: "Offline",
        subtitle: "reconnecting",
        title: "Live updates disconnected — reconnecting",
        connection: "reconnecting",
        description: "Live updates disconnected, reconnecting",
      };
}
