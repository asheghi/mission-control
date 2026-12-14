import { Skeleton } from "../../../ui/primitives/Skeleton";

export function SkeletonRows() {
  return (
    <>
      {[62, 48, 71, 55, 40, 66, 52, 45].map((width, index) => (
        <tr key={index} class="wl-skeleton-row" aria-hidden="true">
          <td class="wl-col-check"><Skeleton class="wl-sk-check" /></td>
          <td class="wl-col-id"><Skeleton style="width:1.75rem" /></td>
          <td class="wl-col-title"><Skeleton style={`width:${width}%`} /></td>
          <td class="wl-col-status"><Skeleton style="width:5rem" /></td>
          <td class="wl-col-priority"><Skeleton style="width:4rem" /></td>
          <td class="wl-col-assignee"><Skeleton style="width:5.5rem" /></td>
          <td class="wl-col-due"><Skeleton style="width:3.5rem" /></td>
          <td class="wl-col-estimate"><Skeleton style="width:1.75rem" /></td>
          <td class="wl-col-updated"><Skeleton style="width:4rem" /></td>
        </tr>
      ))}
    </>
  );
}
