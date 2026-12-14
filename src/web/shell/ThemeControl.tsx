import { Icon } from "../ui/icons/Icon";
import { Button } from "../ui/primitives/Button";
import type { ResolvedTheme } from "../theme/themeTypes";

export interface ThemeControlProps {
  theme: ResolvedTheme;
  onToggle: () => void;
}

export function ThemeControl({ theme, onToggle }: ThemeControlProps) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} theme`;
  return (
    <Button variant="ghost" size="icon-sm" class="theme-toggle" aria-label={label} aria-pressed={theme === "dark"} title={label} onClick={onToggle}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={16} class="theme-icon" />
    </Button>
  );
}
