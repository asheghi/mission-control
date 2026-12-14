import { EmptyState } from "../../ui/primitives/EmptyState";
import { LinkButton } from "../../ui/primitives/LinkButton";
import type { MineTab } from "./types";

export function MineEmpty({ tab }: { tab: MineTab }) {
  return tab === "done" ? (
    <EmptyState icon="check" title="Nothing finished yet" description="Work you complete shows up here." class="mine-empty" />
  ) : (
    <EmptyState
      icon="inbox"
      title="Nothing on your plate"
      description="Nothing is assigned to you and nobody has mentioned you. Pick something up from the backlog."
      action={<LinkButton href="#/backlog" variant="outline" size="sm" icon="backlog">Browse backlog</LinkButton>}
      class="mine-empty"
    />
  );
}
