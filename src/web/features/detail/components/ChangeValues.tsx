import { Icon } from "../../../ui/icons/Icon";
import { cn } from "../../../ui/primitives/cn";

/** "To do → In progress" as quiet chips; either side may be absent. */
export function ChangeValues({ from, to }: { from: string | null; to: string | null }) {
  if (from === null && to === null) return null;
  return (
    <span class="dv-change">
      {" "}
      {from !== null ? <span class={cn("dv-chip", to !== null && "is-old")}>{from}</span> : null}
      {from !== null && to !== null ? <Icon name="arrowRight" size={12} class="dv-change-arrow" /> : null}
      {to !== null ? <span class="dv-chip">{to}</span> : null}
    </span>
  );
}
