import { openCompose } from "../../../lib/bus/openCompose";
import { openCreateItem } from "../../../lib/bus/openCreateItem";
import { DropdownMenu } from "../../../ui/overlays/DropdownMenu";
import type { MenuEntry } from "../../../ui/overlays/DropdownMenu";
import { Icon } from "../../../ui/icons/Icon";
import type { IconName } from "../../../ui/icons/Icon";
import { backlogItemLabel } from "../moves/backlogItemLabel";
import type { BacklogItem, BacklogMoveAction } from "../types";
import type { FocusKey } from "./rowTypes";

export function RowMenu({ item, actions, hasChildren, busy, onMove, onDelete }: {
  readonly item: BacklogItem;
  readonly actions: readonly BacklogMoveAction[];
  readonly hasChildren: boolean;
  readonly busy: boolean;
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  readonly onDelete: (item: BacklogItem) => void;
}) {
  const moveEntry = (id: string, label: string, icon: IconName, shortcut?: string): MenuEntry => {
    const available = actions.find((action) => action.id === id);
    return {
      label,
      icon,
      ...(shortcut !== undefined ? { shortcut } : {}),
      disabled: busy || available === undefined,
      onSelect: () => { if (available !== undefined) onMove(available, "menu"); },
    };
  };
  const root = actions.find((action) => action.id === "root");
  const items: MenuEntry[] = [
    { label: "Open", icon: "externalLink", onSelect: () => { location.hash = `#/item/${item.id}`; } },
    { label: "Add sub-item", icon: "plus", onSelect: () => openCreateItem({ parentId: item.id }) },
    { label: "Compose sub-items with AI", icon: "sparkles", onSelect: () => { openCompose({ parentId: item.id }); } },
    { kind: "separator" },
    moveEntry("up", "Move up", "arrowUp", "Alt ↑"),
    moveEntry("down", "Move down", "arrowDown", "Alt ↓"),
    moveEntry("indent", "Indent", "cornerDownRight", "Alt →"),
    moveEntry("outdent", "Outdent", "chevronLeft", "Alt ←"),
    ...(root !== undefined ? [{ label: "Move to top level", icon: "arrowUp", disabled: busy, onSelect: () => onMove(root, "menu") } satisfies MenuEntry] : []),
    { kind: "separator" },
    {
      label: hasChildren ? "Delete (has sub-items)" : "Delete",
      icon: "trash",
      destructive: true,
      disabled: hasChildren,
      onSelect: () => onDelete(item),
    },
  ];
  return (
    <DropdownMenu
      items={items}
      width={220}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <button
            type="button"
            ref={ref}
            class="bl-icon-btn bl-row-menu"
            data-focus-key="menu"
            aria-label={`Actions for ${backlogItemLabel(item)}`}
            title="Actions"
            {...rest}
          >
            <Icon name="more" size={16} />
          </button>
        );
      }}
    />
  );
}
