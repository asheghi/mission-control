import type { liveIndicatorState } from "../ui-state/liveIndicatorState";
import type { ResolvedTheme } from "../theme/themeTypes";
import type { ComponentViewDefinition } from "./types";

export interface NavEntry extends ComponentViewDefinition {
  readonly name: string;
}

export type LiveIndicator = ReturnType<typeof liveIndicatorState>;

export interface SidebarProps {
  navEntries: readonly NavEntry[];
  active: readonly boolean[];
  live: LiveIndicator;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onOpenLabels: () => void;
  onOpenShortcuts: () => void;
  onCloseNav: () => void;
}
