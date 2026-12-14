// Work-item vocabulary shared by every view: how a status, priority, type,
// label, due date, estimate, or assignee looks — and the pickers that change
// them. One definition, so a status never reads differently in two places.
import type { WorkStatus } from "../../../domain/types";

/** Linear-style status glyph: empty, half, blocked, and completed circles. */
export function StatusIcon({ status, size = 14 }: { status: WorkStatus; size?: number }) {
  return (
    <svg class={`status-icon status-icon-${status}`} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      {status === "todo" ? <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5" /> : null}
      {status === "doing" ? (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M7 3.5A3.5 3.5 0 0 1 7 10.5Z" fill="currentColor" />
        </>
      ) : null}
      {status === "blocked" ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="M4.5 7h5" stroke="var(--background)" stroke-width="1.6" stroke-linecap="round" />
        </>
      ) : null}
      {status === "done" ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="M4.3 7.2 6.2 9 9.7 5.3" fill="none" stroke="var(--background)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </>
      ) : null}
    </svg>
  );
}
