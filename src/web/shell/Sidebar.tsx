import { openCommandPalette } from "../lib/bus/openCommandPalette";
import { openCompose } from "../lib/bus/openCompose";
import { openCreateItem } from "../lib/bus/openCreateItem";
import { useDirectory } from "../lib/directory/useDirectory";
import { Icon } from "../ui/icons/Icon";
import { DropdownMenu } from "../ui/overlays/DropdownMenu";
import { Avatar } from "../ui/primitives/Avatar";
import { Button } from "../ui/primitives/Button";
import { Kbd } from "../ui/primitives/Kbd";
import { NAV_ICONS } from "./navIcons";
import type { SidebarProps } from "./navTypes";
import { ThemeControl } from "./ThemeControl";

export function Sidebar({ navEntries, active, live, theme, onToggleTheme, onSignOut, onOpenLabels, onOpenShortcuts, onCloseNav }: SidebarProps) {
  const me = useDirectory().me;
  return (
    <aside class="sidebar" aria-label="Sidebar">
      <div class="sidebar-header">
        <a class="brand" href="#/backlog" aria-label="MissionControl home">
          <span class="brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span>MissionControl</span>
        </a>
        <Button variant="ghost" size="icon-sm" class="sidebar-close" aria-label="Close navigation" onClick={onCloseNav}>
          <Icon name="x" size={16} />
        </Button>
      </div>
      <div class="sidebar-actions">
        <Button class="sidebar-new" icon="plus" onClick={() => { openCreateItem(); }}>
          New item
          <Kbd class="sidebar-kbd">C</Kbd>
        </Button>
        <button type="button" class="sidebar-compose" onClick={() => { openCompose(); }}>
          <Icon name="sparkles" size={15} />
          <span>Compose with AI</span>
          <Kbd>A</Kbd>
        </button>
        <button type="button" class="sidebar-search" onClick={() => { openCommandPalette(); }}>
          <Icon name="search" size={15} />
          <span>Search…</span>
          <Kbd>Ctrl K</Kbd>
        </button>
      </div>
      <nav class="sidebar-nav" aria-label="Primary navigation">
        <p class="sidebar-group-label">Workspace</p>
        {navEntries.map((entry, index) => (
          <a
            key={entry.name}
            href={entry.href}
            class={active[index] ? "active" : ""}
            aria-current={active[index] ? "page" : undefined}
          >
            <Icon name={NAV_ICONS[entry.name] ?? "arrowRight"} size={16} />
            <span>{entry.title}</span>
          </a>
        ))}
        <p class="sidebar-group-label">Manage</p>
        <button type="button" class="sidebar-link" onClick={onOpenLabels}>
          <Icon name="tag" size={16} />
          <span>Labels</span>
        </button>
        <button type="button" class="sidebar-link" onClick={onOpenShortcuts}>
          <Icon name="keyboard" size={16} />
          <span>Shortcuts</span>
        </button>
      </nav>
      <div class="sidebar-footer">
        <span
          class={`live-indicator${live.connection === "connected" ? "" : " offline"}`}
          role="status"
          aria-live="polite"
          aria-label={live.description}
          title={live.title}
          data-connection={live.connection}
        >
          <span class="live-dot" aria-hidden="true" />
          <span class="live-label">{live.label}</span>
          <span class="live-detail">{live.subtitle}</span>
        </span>
        <ThemeControl theme={theme} onToggle={onToggleTheme} />
        <DropdownMenu
          align="start"
          width={220}
          trigger={(props) => {
            const { ref, ...rest } = props;
            return (
              <button type="button" class="sidebar-user" data-action="account-menu" ref={ref} {...rest} aria-label="Account menu">
                {me !== null ? <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="sm" /> : <span class="ui-avatar ui-avatar-sm ui-avatar-empty" />}
                <span class="sidebar-user-name">{me?.name ?? "…"}</span>
                <Icon name="chevronsUpDown" size={14} />
              </button>
            );
          }}
          items={[
            { kind: "label", label: me !== null ? `Signed in as ${me.name}` : "Signed in" },
            { label: "My work", icon: "inbox", onSelect: () => { location.hash = "#/mine"; } },
            { label: "Keyboard shortcuts", icon: "keyboard", shortcut: "?", onSelect: onOpenShortcuts },
            { kind: "separator" },
            { label: "Sign out", icon: "logOut", destructive: true, onSelect: onSignOut },
          ]}
        />
      </div>
    </aside>
  );
}
