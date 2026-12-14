import { useCallback, useEffect, useState } from "preact/hooks";
import { applyThemePreference } from "../../theme/applyThemePreference";
import { readThemePreference } from "../../theme/readThemePreference";
import { resolvedTheme } from "../../theme/resolvedTheme";
import { saveThemePreference } from "../../theme/saveThemePreference";
import { systemTheme } from "../../theme/systemTheme";
import { THEME_STORAGE_KEY } from "../../theme/THEME_STORAGE_KEY";
import type { ResolvedTheme, ThemePreference } from "../../theme/themeTypes";

/** The theme preference, the theme it resolves to, and the toggle that flips it. */
export function useThemeState(): { activeTheme: ResolvedTheme; toggleTheme: () => void } {
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => readThemePreference());
  const [activeTheme, setActiveTheme] = useState<ResolvedTheme>(() => resolvedTheme(themePreference));

  const toggleTheme = useCallback(() => {
    const preference: ThemePreference = activeTheme === "dark" ? "light" : "dark";
    saveThemePreference(preference);
    setThemePreference(preference);
    setActiveTheme(preference);
  }, [activeTheme]);

  useEffect(() => {
    applyThemePreference(themePreference);
    setActiveTheme(resolvedTheme(themePreference));
  }, [themePreference]);

  useEffect(() => {
    if (themePreference !== "system" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const synchronizeSystemTheme = () => { setActiveTheme(systemTheme()); };
    synchronizeSystemTheme();
    media.addEventListener("change", synchronizeSystemTheme);
    return () => { media.removeEventListener("change", synchronizeSystemTheme); };
  }, [themePreference]);

  useEffect(() => {
    const synchronizeTheme = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      const preference = readThemePreference();
      applyThemePreference(preference);
      setThemePreference(preference);
      setActiveTheme(resolvedTheme(preference));
    };
    window.addEventListener("storage", synchronizeTheme);
    return () => { window.removeEventListener("storage", synchronizeTheme); };
  }, []);

  return { activeTheme, toggleTheme };
}
