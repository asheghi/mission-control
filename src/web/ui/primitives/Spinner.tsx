import { Icon } from "../icons/Icon";

export function Spinner({ size = 16, label = "Loading" }: { size?: number; label?: string }) {
  return (
    <span class="ui-spinner" role="status">
      <Icon name="loader" size={size} class="ui-spin" />
      <span class="sr-only">{label}</span>
    </span>
  );
}
