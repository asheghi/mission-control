import { cn } from "../../../ui/primitives/cn";
import { absoluteTime } from "../../../lib/dates/absoluteTime";
import { relativeTime } from "../../../lib/dates/relativeTime";

/** "3 hours ago", with the exact instant on hover and for assistive tech. */
export function TimeAgo({ iso, class: className }: { iso: string; class?: string }) {
  return <time class={cn("dv-time", className)} dateTime={iso} title={absoluteTime(iso)}>{relativeTime(iso)}</time>;
}
