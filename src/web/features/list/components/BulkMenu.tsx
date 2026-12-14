import type { ComponentChildren } from "preact";
import { Popover } from "../../../ui/overlays/Popover";
interface BulkMenuProps {
  label: string;
  icon: ComponentChildren;
  disabled: boolean;
  width?: number;
  children: (close: () => void) => ComponentChildren;
}

export function BulkMenu({ label, icon, disabled, width = 240, children }: BulkMenuProps) {
  return (
    <Popover
      side="top"
      align="center"
      width={width}
      role="listbox"
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <button type="button" ref={ref} class="wl-bulk-btn" disabled={disabled} aria-label={`${label} for selected items`} {...rest}>
            {icon}
            <span class="wl-bulk-btn-text">{label}</span>
          </button>
        );
      }}
    >
      {children}
    </Popover>
  );
}
