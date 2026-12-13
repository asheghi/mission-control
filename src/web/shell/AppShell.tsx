import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import * as api from "../api.js";
import { isTerminalAuthError } from "../public-errors.js";
import { views } from "../views";
import { createLiveRefreshController, canonicalHash, liveIndicatorState, navigationState, resolveHashRoute } from "../ui-state.js";
import { ViewHost } from "./ViewHost";
import { safeErrorMessage } from "./safe-error";
import { applyThemePreference, readThemePreference, resolvedTheme as getResolvedTheme, saveThemePreference, systemTheme, THEME_STORAGE_KEY, type ResolvedTheme, type ThemePreference } from "../theme";
import type { ComponentViewDefinition, EventStreamHandle, LiveController, ViewRoute } from "./types";
import { itemCreated, openCommandPalette, openCreateItem } from "../lib/bus";
import { refreshDirectory, resetDirectory, useDirectory } from "../lib/directory";
import { Avatar, Button, Dialog, DropdownMenu, Icon, Kbd, Toaster, type IconName } from "../ui";
import { CommandPalette, type PaletteAction } from "./CommandPalette";
import { CreateItemDialog } from "./CreateItemDialog";
import { LabelsDialog } from "./LabelsDialog";

interface ThemeControlProps {
  theme: ResolvedTheme;
  onToggle: () => void;
}

interface LoginProps extends ThemeControlProps {
  onSignedIn: (hash: string) => void;
}

function ThemeControl({ theme, onToggle }: ThemeControlProps) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} theme`;
  return (
    <Button variant="ghost" size="icon-sm" class="theme-toggle" aria-label={label} aria-pressed={theme === "dark"} title={label} onClick={onToggle}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={16} class="theme-icon" />
    </Button>
  );
}

const NAV_ICONS: Readonly<Record<string, IconName>> = {
  backlog: "backlog",
  board: "board",
  list: "list",
  mine: "inbox",
  insights: "chart",
};

const NAV_SHORTCUTS: Readonly<Record<string, string>> = {
  backlog: "G B",
  board: "G K",
  list: "G L",
  mine: "G M",
  insights: "G I",
};

const SHORTCUT_GROUPS: readonly { title: string; keys: readonly [string, string][] }[] = [
  { title: "Global", keys: [["Ctrl K  or  /", "Open the command palette"], ["C", "Create a work item"], ["?", "Show keyboard shortcuts"], ["Esc", "Close a dialog or menu"]] },
  { title: "Navigation", keys: [["G then B", "Backlog"], ["G then K", "Board"], ["G then L", "All work"], ["G then M", "My work"], ["G then I", "Insights"]] },
  { title: "Forms", keys: [["Ctrl Enter", "Submit (new item, comment)"], ["↑ ↓ Enter", "Choose in any picker"]] },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function validCurrentHash(): string {
  const candidate = location.hash;
  if (candidate === "#/board" || candidate === "#/backlog" || candidate === "#/insights" || /^#\/mine(?:\?.*)?$/.test(candidate) || /^#\/list(?:\?.*)?$/.test(candidate) || /^#\/item\/[1-9]\d*$/.test(candidate)) {
    return candidate;
  }
  return "#/backlog";
}

function Login({ onSignedIn, theme, onToggle }: LoginProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const requestGeneration = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
    return () => {
      requestGeneration.current += 1;
    };
  }, []);

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    const generation = ++requestGeneration.current;
    setBusy(true);
    setError("");
    const token = inputRef.current?.value.trim() ?? "";
    try {
      api.setToken(token);
      await api.listLabels();
      if (generation !== requestGeneration.current) return;
      const destination = validCurrentHash();
      if (location.hash !== destination) location.hash = destination;
      onSignedIn(destination);
    } catch (caught: unknown) {
      if (generation !== requestGeneration.current) return;
      api.setToken(null);
      setError(isTerminalAuthError(caught) ? "That token was not accepted." : `Sign-in failed: ${safeErrorMessage(caught)}`);
      // The failure is the first thing a keyboard user lands on, so the next
      // Tab press moves to the field that needs the corrected token.
      errorRef.current?.focus();
    } finally {
      if (generation === requestGeneration.current) setBusy(false);
    }
  };

  return (
    <div class="auth-shell">
      <div class="auth-header">
        <div class="auth-brand" aria-hidden="true">
          <span class="brand-mark"><span /><span /><span /></span>
          <span>MissionControl</span>
        </div>
        <ThemeControl theme={theme} onToggle={onToggle} />
      </div>
      <form class="ui-card login" onSubmit={submit}>
        <div class="login-heading">
          <span class="login-icon"><Icon name="layers" size={20} /></span>
          <h1>Sign in to MissionControl</h1>
          <p>Paste the access token issued for your participant.</p>
        </div>
        <div class="ui-field">
          <label class="ui-label" for="api-token">Access token</label>
          <input
            id="api-token"
            ref={inputRef}
            class="ui-input"
            type="password"
            name="api-token"
            placeholder="wb_…"
            autoComplete="off"
            spellcheck={false}
          />
          <p class="ui-field-hint">Need access? Ask an administrator for a participant token.</p>
        </div>
        <div ref={errorRef} class="error" role="alert" aria-live="assertive" tabIndex={-1}>{error}</div>
        <button class="ui-btn ui-btn-default ui-btn-size-default primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}

export function AppShell() {
  const [signedIn, setSignedIn] = useState(() => Boolean(api.getToken()));
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => readThemePreference());
  const [activeTheme, setActiveTheme] = useState<ResolvedTheme>(() => getResolvedTheme(themePreference));
  const [hash, setHash] = useState(() => location.hash || "#/backlog");
  const [refreshGeneration, setRefreshGeneration] = useState(0);
  const [connected, setConnected] = useState(false);
  const feedRef = useRef<EventStreamHandle | null>(null);
  const startFeedRef = useRef<() => void>(() => undefined);
  const refreshViewRef = useRef<() => void>(() => undefined);

  const toggleTheme = useCallback(() => {
    const preference: ThemePreference = activeTheme === "dark" ? "light" : "dark";
    saveThemePreference(preference);
    setThemePreference(preference);
    setActiveTheme(preference);
  }, [activeTheme]);

  useEffect(() => {
    applyThemePreference(themePreference);
    setActiveTheme(getResolvedTheme(themePreference));
  }, [themePreference]);

  useEffect(() => {
    if (themePreference !== "system" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const synchronizeSystemTheme = () => setActiveTheme(systemTheme());
    synchronizeSystemTheme();
    media.addEventListener("change", synchronizeSystemTheme);
    return () => media.removeEventListener("change", synchronizeSystemTheme);
  }, [themePreference]);

  useEffect(() => {
    const synchronizeTheme = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      const preference = readThemePreference();
      applyThemePreference(preference);
      setThemePreference(preference);
      setActiveTheme(getResolvedTheme(preference));
    };
    window.addEventListener("storage", synchronizeTheme);
    return () => window.removeEventListener("storage", synchronizeTheme);
  }, []);

  refreshViewRef.current = () => setRefreshGeneration((value) => value + 1);

  const controllerRef = useRef<LiveController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = createLiveRefreshController({
      refresh: () => refreshViewRef.current(),
      connect: () => startFeedRef.current(),
      onStateChange: () => setConnected(Boolean(controllerRef.current?.isConnected())),
    }) as LiveController;
  }
  const liveRefresh = controllerRef.current;

  const stopLiveFeed = useCallback(() => {
    const stream = feedRef.current;
    feedRef.current = null;
    liveRefresh.stop();
    stream?.close();
    setConnected(false);
  }, [liveRefresh]);

  const authenticationFailed = useCallback(() => {
    api.setToken(null);
    resetDirectory();
    stopLiveFeed();
    setSignedIn(false);
  }, [stopLiveFeed]);

  startFeedRef.current = () => {
    if (feedRef.current !== null || !api.getToken()) return;
    const token = liveRefresh.sessionId();
    let handle: EventStreamHandle | null = null;
    handle = api.subscribeEvents(
      liveRefresh.guard(token, {
        onEvent: (event: { event: string }) => {
          // Attachment changes alter what the detail view shows, so they belong
          // in the same refresh set as item and comment changes.
          if (
            event.event.startsWith("item.") ||
            event.event.startsWith("comment.") ||
            event.event.startsWith("attachment.")
          ) {
            liveRefresh.viewEvent();
          }
          if (event.event.startsWith("label.") || event.event.startsWith("participant.")) {
            void refreshDirectory();
            liveRefresh.viewEvent();
          }
        },
        onComment: () => liveRefresh.connected(),
        onClose: () => {
          if (feedRef.current === handle) feedRef.current = null;
          liveRefresh.disconnected();
        },
        onError: (error: unknown) => {
          if (feedRef.current === handle) feedRef.current = null;
          if (error instanceof api.ApiError && (error.status === 401 || error.status === 403)) {
            authenticationFailed();
            return;
          }
          liveRefresh.disconnected();
        },
      }),
    ) as EventStreamHandle;
    feedRef.current = handle;
  };

  useEffect(() => {
    if (!signedIn) {
      stopLiveFeed();
      return;
    }
    liveRefresh.start();
    startFeedRef.current();
    return () => stopLiveFeed();
  }, [signedIn, liveRefresh, stopLiveFeed]);

  useEffect(() => {
    const routeChanged = () => {
      setHash(location.hash || "#/backlog");
    };
    const focusLeft = () => liveRefresh.handleBlur();
    window.addEventListener("hashchange", routeChanged);
    window.addEventListener("workboard:authentication-failed", authenticationFailed);
    document.addEventListener("focusout", focusLeft, true);
    return () => {
      window.removeEventListener("hashchange", routeChanged);
      window.removeEventListener("workboard:authentication-failed", authenticationFailed);
      document.removeEventListener("focusout", focusLeft, true);
    };
  }, [authenticationFailed, liveRefresh]);

  const route = useMemo(() => resolveHashRoute(views, hash) as ViewRoute, [hash]);

  // The URL must name the view that is actually rendered. A bare URL or an
  // unrecognised hash still falls back to the default view, but leaving the
  // address bar untouched made the page and the URL disagree — and left no
  // navigation entry marked current. `replaceState` keeps this out of the
  // history stack: the user did not navigate anywhere.
  useEffect(() => {
    if (!signedIn) return;
    const canonical = canonicalHash(views, location.hash);
    if (canonical === location.hash) return;
    history.replaceState(history.state ?? null, "", canonical);
    setHash(canonical);
  }, [signedIn, hash]);
  const navEntries = useMemo(
    () => Object.entries(views as Record<string, ComponentViewDefinition>)
      .filter(([, entry]) => !entry.hidden)
      .map(([name, entry]) => ({ ...entry, name })),
    [],
  );
  // An item page belongs to whichever section the user opened it from, so the
  // sidebar keeps that section highlighted instead of always pointing at Board.
  const sectionRef = useRef("backlog");
  const sectionMatch = /^#\/([a-z]+)/.exec(hash);
  const section = sectionMatch?.[1];
  if (section && section !== "item" && navEntries.some((entry) => entry.name === section)) sectionRef.current = section;
  const nav = navigationState(navEntries, hash, sectionRef.current);
  const live = liveIndicatorState(connected);

  if (!signedIn) {
    return (
      <main class="content">
        <Login
          theme={activeTheme}
          onToggle={toggleTheme}
          onSignedIn={(destination) => {
            setHash(destination);
            setSignedIn(true);
          }}
        />
      </main>
    );
  }

  return (
    <SignedInLayout
      hash={hash}
      navEntries={navEntries}
      active={nav.active}
      live={live}
      theme={activeTheme}
      onToggleTheme={toggleTheme}
      onSignOut={authenticationFailed}
      onRefresh={() => refreshViewRef.current()}
    >
      <ViewHost
        key={hash}
        view={route.view}
        params={route.params}
        refreshGeneration={refreshGeneration}
        onAuthenticationFailure={authenticationFailed}
      />
    </SignedInLayout>
  );
}

interface NavEntry extends ComponentViewDefinition {
  readonly name: string;
}

interface SignedInLayoutProps {
  hash: string;
  navEntries: readonly NavEntry[];
  active: readonly boolean[];
  live: ReturnType<typeof liveIndicatorState>;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  children: preact.ComponentChildren;
}

function SignedInLayout({ hash, navEntries, active, live, theme, onToggleTheme, onSignOut, onRefresh, children }: SignedInLayoutProps) {
  const directory = useDirectory();
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => { void refreshDirectory(); }, []);
  useEffect(() => itemCreated.listen(() => onRefresh()), [onRefresh]);
  useEffect(() => setMobileNavOpen(false), [hash]);

  // Global keyboard shortcuts. Single keys are ignored while typing; the
  // palette chord works everywhere. "g" opens a 1.2 s window for a second key.
  useEffect(() => {
    let pendingG = 0;
    const goto: Record<string, string> = { b: "#/backlog", k: "#/board", l: "#/list", m: "#/mine", i: "#/insights" };
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openCommandPalette();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (isTypingTarget(event.target) || document.querySelector("dialog[open], .ui-popover:popover-open") !== null) return;
      const key = event.key.toLowerCase();
      if (pendingG > Date.now()) {
        pendingG = 0;
        const target = goto[key];
        if (target !== undefined) { event.preventDefault(); location.hash = target; }
        return;
      }
      if (key === "g") { pendingG = Date.now() + 1200; return; }
      if (key === "c") { event.preventDefault(); openCreateItem(); return; }
      if (key === "/") { event.preventDefault(); openCommandPalette(); return; }
      if (event.key === "?") { event.preventDefault(); setShortcutsOpen(true); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const navigation: PaletteAction[] = navEntries.map((entry) => ({
    id: `nav-${entry.name}`,
    label: `Go to ${entry.title}`,
    icon: NAV_ICONS[entry.name] ?? "arrowRight",
    ...(NAV_SHORTCUTS[entry.name] !== undefined ? { shortcut: NAV_SHORTCUTS[entry.name] } : {}),
    run: () => { location.hash = entry.href; },
  }));
  const actions: PaletteAction[] = [
    { id: "create", label: "Create work item", icon: "plus", shortcut: "C", keywords: "new add", run: () => openCreateItem() },
    { id: "labels", label: "Manage labels", icon: "tag", keywords: "tags", run: () => setLabelsOpen(true) },
    { id: "overdue", label: "Show overdue work", icon: "clock", keywords: "late due", run: () => { location.hash = "#/list?due=overdue"; } },
    { id: "theme", label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`, icon: theme === "dark" ? "sun" : "moon", keywords: "dark light mode", run: onToggleTheme },
    { id: "shortcuts", label: "Keyboard shortcuts", icon: "keyboard", shortcut: "?", keywords: "help keys", run: () => setShortcutsOpen(true) },
    { id: "signout", label: "Sign out", icon: "logOut", keywords: "logout", run: onSignOut },
  ];

  const skipToContent = (event: MouseEvent): void => {
    event.preventDefault();
    const content = document.getElementById("content");
    content?.focus();
    content?.scrollIntoView();
  };

  const me = directory.me;
  return (
    <div class={`app-layout${mobileNavOpen ? " nav-open" : ""}`}>
      <a class="skip-link" href="#content" onClick={skipToContent}>Skip to content</a>
      <aside class="sidebar" aria-label="Sidebar">
        <div class="sidebar-header">
          <a class="brand" href="#/backlog" aria-label="MissionControl home">
            <span class="brand-mark" aria-hidden="true"><span /><span /><span /></span>
            <span>MissionControl</span>
          </a>
          <Button variant="ghost" size="icon-sm" class="sidebar-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>
            <Icon name="x" size={16} />
          </Button>
        </div>
        <div class="sidebar-actions">
          <Button class="sidebar-new" icon="plus" onClick={() => openCreateItem()}>
            New item
            <Kbd class="sidebar-kbd">C</Kbd>
          </Button>
          <button type="button" class="sidebar-search" onClick={() => openCommandPalette()}>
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
          <button type="button" class="sidebar-link" onClick={() => setLabelsOpen(true)}>
            <Icon name="tag" size={16} />
            <span>Labels</span>
          </button>
          <button type="button" class="sidebar-link" onClick={() => setShortcutsOpen(true)}>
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
                <button type="button" class="sidebar-user" data-action="account-menu" ref={ref as (element: HTMLButtonElement | null) => void} {...rest} aria-label="Account menu">
                  {me !== null ? <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="sm" /> : <span class="ui-avatar ui-avatar-sm ui-avatar-empty" />}
                  <span class="sidebar-user-name">{me?.name ?? "…"}</span>
                  <Icon name="chevronsUpDown" size={14} />
                </button>
              );
            }}
            items={[
              { kind: "label", label: me !== null ? `Signed in as ${me.name}` : "Signed in" },
              { label: "My work", icon: "inbox", onSelect: () => { location.hash = "#/mine"; } },
              { label: "Keyboard shortcuts", icon: "keyboard", shortcut: "?", onSelect: () => setShortcutsOpen(true) },
              { kind: "separator" },
              { label: "Sign out", icon: "logOut", destructive: true, onSelect: onSignOut },
            ]}
          />
        </div>
      </aside>
      <div class="sidebar-scrim" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />
      <div class="app-main">
        <header class="mobile-header">
          <Button variant="ghost" size="icon-sm" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
            <Icon name="sidebar" size={16} />
          </Button>
          <span class="mobile-title">MissionControl</span>
          <Button variant="ghost" size="icon-sm" aria-label="Search" onClick={() => openCommandPalette()}><Icon name="search" size={16} /></Button>
          <Button size="icon-sm" aria-label="New item" onClick={() => openCreateItem()}><Icon name="plus" size={16} /></Button>
        </header>
        <main class="content" id="content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <CreateItemDialog />
      <CommandPalette navigation={navigation} actions={actions} />
      <LabelsDialog open={labelsOpen} onOpenChange={setLabelsOpen} />
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} title="Keyboard shortcuts" size="md">
        <div class="shortcut-groups">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3>{group.title}</h3>
              <dl>
                {group.keys.map(([keys, description]) => (
                  <div key={keys} class="shortcut-row">
                    <dt>{description}</dt>
                    <dd>{keys.split("  or  ").map((alt, index) => (
                      <span key={alt}>{index > 0 ? <span class="muted"> or </span> : null}{alt.split(" ").filter((k) => k !== "then").map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
                    ))}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Dialog>
      <Toaster />
    </div>
  );
}
