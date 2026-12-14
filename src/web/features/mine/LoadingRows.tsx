import { Skeleton } from "../../ui/primitives/Skeleton";

export function LoadingRows() {
  return (
    <div class="mine-skeleton" aria-hidden="true">
      {[58, 72, 44, 64, 50].map((width, index) => (
        <div key={index} class="mine-skeleton-row">
          <Skeleton class="mine-sk-dot" />
          <Skeleton style={`width:${width}%`} />
          <Skeleton style="width:4rem;margin-left:auto" />
        </div>
      ))}
    </div>
  );
}
