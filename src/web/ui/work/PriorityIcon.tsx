import type { Priority } from "../../../domain/types";

export function PriorityIcon({ priority, size = 14 }: { priority: Priority; size?: number }) {
  if (priority === 0) {
    return (
      <svg class="priority-icon priority-0" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <path d="M7 4v3.6M7 9.8v.1" stroke="var(--background)" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    );
  }
  const filled = 4 - priority; // P1 → 3 bars, P2 → 2, P3 → 1
  return (
    <svg class={`priority-icon priority-${priority}`} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <rect key={index} x={1.5 + index * 4} y={9 - index * 3} width="3" height={3.5 + index * 3} rx="1" fill="currentColor" opacity={index < filled ? 1 : 0.25} />
      ))}
    </svg>
  );
}
