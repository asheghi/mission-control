import type { WorkboardEvent } from "../../app/events";

export function formatSseEvent(event: WorkboardEvent): string {
  return `id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}
