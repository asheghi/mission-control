export function EstimateBadge({ estimate }: { estimate: number }) {
  return (
    <span class="estimate-badge" title={`Estimate: ${estimate} point${estimate === 1 ? "" : "s"}`}>
      {estimate}
      <span class="estimate-unit">pt</span>
    </span>
  );
}
