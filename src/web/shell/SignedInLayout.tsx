import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import { itemCreated } from "../lib/bus/itemCreated";
import { openCommandPalette } from "../lib/bus/openCommandPalette";
import { openCompose } from "../lib/bus/openCompose";
import { openCreateItem } from "../lib/bus/openCreateItem";
import { refreshDirectory } from "../lib/directory/refreshDirectory";
import { Icon } from "../ui/icons/Icon";
import { Button } from "../ui/primitives/Button";
import { Toaster } from "../ui/toast/Toaster";
import { CommandPalette, type PaletteAction } from "./CommandPalette";
import { ComposeDialog } from "../features/compose/ComposeDialog";
import { CreateItemDialog } from "./CreateItemDialog";
import { useGlobalShortcuts } from "./hooks/useGlobalShortcuts";
import { LabelsDialog } from "./LabelsDialog";
import { NAV_ICONS } from "./navIcons";
import { NAV_SHORTCUTS } from "./navShortcuts";
import type { SidebarProps } from "./navTypes";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Sidebar } from "./Sidebar";

interface SignedInLayoutProps extends Pick<SidebarProps, "navEntries" | "active" | "live" | "theme"> {
  hash: string;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  children: ComponentChildren;
}

export function SignedInLayout({ hash, navEntries, active, live, theme, onToggleTheme, onSignOut, onRefresh, children }: SignedInLayoutProps) {
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const showShortcuts = useCallback(() => { setShortcutsOpen(true); }, []);

  useEffect(() => { void refreshDirectory(); }, []);
  useEffect(() => itemCreated.listen(() => { onRefresh(); }), [onRefresh]);
  useEffect(() => { setMobileNavOpen(false); }, [hash]);
  useGlobalShortcuts(showShortcuts);

  const navigation: PaletteAction[] = navEntries.map((entry) => ({
    id: `nav-${entry.name}`,
    label: `Go to ${entry.title}`,
    icon: NAV_ICONS[entry.name] ?? "arrowRight",
    ...(NAV_SHORTCUTS[entry.name] !== undefined ? { shortcut: NAV_SHORTCUTS[entry.name] } : {}),
    run: () => { location.hash = entry.href; },
  }));
  const actions: PaletteAction[] = [
    { id: "create", label: "Create work item", icon: "plus", shortcut: "C", keywords: "new add", run: () => { openCreateItem(); } },
    { id: "compose", label: "Compose work items with AI", icon: "sparkles", shortcut: "A", keywords: "ai agent draft plan generate claude codex opencode", run: () => { openCompose(); } },
    { id: "labels", label: "Manage labels", icon: "tag", keywords: "tags", run: () => { setLabelsOpen(true); } },
    { id: "overdue", label: "Show overdue work", icon: "clock", keywords: "late due", run: () => { location.hash = "#/list?due=overdue"; } },
    { id: "theme", label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`, icon: theme === "dark" ? "sun" : "moon", keywords: "dark light mode", run: onToggleTheme },
    { id: "shortcuts", label: "Keyboard shortcuts", icon: "keyboard", shortcut: "?", keywords: "help keys", run: showShortcuts },
    { id: "signout", label: "Sign out", icon: "logOut", keywords: "logout", run: onSignOut },
  ];

  const skipToContent = (event: MouseEvent): void => {
    event.preventDefault();
    const content = document.getElementById("content");
    content?.focus();
    content?.scrollIntoView();
  };

  return (
    <div class={`app-layout${mobileNavOpen ? " nav-open" : ""}`}>
      <a class="skip-link" href="#content" onClick={skipToContent}>Skip to content</a>
      <Sidebar
        navEntries={navEntries}
        active={active}
        live={live}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onSignOut={onSignOut}
        onOpenLabels={() => { setLabelsOpen(true); }}
        onOpenShortcuts={showShortcuts}
        onCloseNav={() => { setMobileNavOpen(false); }}
      />
      <div class="sidebar-scrim" onClick={() => { setMobileNavOpen(false); }} aria-hidden="true" />
      <div class="app-main">
        <header class="mobile-header">
          <Button variant="ghost" size="icon-sm" aria-label="Open navigation" onClick={() => { setMobileNavOpen(true); }}>
            <Icon name="sidebar" size={16} />
          </Button>
          <span class="mobile-title">MissionControl</span>
          <Button variant="ghost" size="icon-sm" aria-label="Search" onClick={() => { openCommandPalette(); }}><Icon name="search" size={16} /></Button>
          <Button size="icon-sm" aria-label="New item" onClick={() => { openCreateItem(); }}><Icon name="plus" size={16} /></Button>
        </header>
        <main class="content" id="content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <CreateItemDialog />
      <ComposeDialog />
      <CommandPalette navigation={navigation} actions={actions} />
      <LabelsDialog open={labelsOpen} onOpenChange={setLabelsOpen} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <Toaster />
    </div>
  );
}
