import { Icon } from "../../../ui/icons/Icon";
import type { IconName } from "../../../ui/icons/Icon";

export function MiniEmpty({ icon, title }: { icon: IconName; title: string }) {
  return (
    <div class="insights-mini-empty">
      <span class="ui-empty-icon"><Icon name={icon} size={16} /></span>
      <span>{title}</span>
    </div>
  );
}
