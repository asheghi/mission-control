import { cn } from "../../../ui/primitives/cn";

export function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 5;
  const circumference = 2 * Math.PI * radius;
  const fraction = total === 0 ? 0 : done / total;
  return (
    <span class={cn("bl-progress", done === total && total > 0 && "is-complete")} title={`${done} of ${total} sub-items done`}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r={radius} fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="2" />
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-dasharray={`${circumference * fraction} ${circumference}`}
          transform="rotate(-90 7 7)"
        />
      </svg>
      <span class="sr-only">{done} of {total} sub-items done</span>
      <span aria-hidden="true">{done}/{total}</span>
    </span>
  );
}
