import type { SseEvent } from "./types";

export function parseSseFrame(frame: string): SseEvent {
  const lines = frame.split("\n");
  let event = "message";
  let data = "";
  for (const line of lines) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (event === "message" && data === "") return { event: ": heartbeat", data: "", raw: frame };
  return { event, data, payload: data ? (JSON.parse(data) as unknown) : null, raw: frame };
}
