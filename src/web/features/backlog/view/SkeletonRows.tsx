import { Skeleton } from "../../../ui/primitives/Skeleton";
import { COLUMN_COUNT } from "./COLUMN_COUNT";

export function SkeletonRows() {
  return (
    <>
      {[62, 48, 71, 39, 55, 66, 44].map((width, index) => (
        <tr class="bl-row bl-skeleton-row" key={index} aria-hidden="true">
          <td class="bl-cell-main" colSpan={COLUMN_COUNT}>
            <div class="bl-skeleton">
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-id" />
              <Skeleton style={`width:${width}%`} />
              <span class="bl-skeleton-spacer" />
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-avatar" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}
