import { applyThemePreference } from "./applyThemePreference";
import { THEME_STORAGE_KEY } from "./THEME_STORAGE_KEY";
import { themeStorage } from "./themeStorage";
import type { ThemePreference } from "./themeTypes";

export function saveThemePreference(preference: ThemePreference): void {
  try {
    const target = themeStorage();
    if (target === null) return;
    if (preference === "system") target.removeItem(THEME_STORAGE_KEY);
    else target.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Private browsing and locked-down storage must not break the dashboard.
  } finally {
    applyThemePreference(preference);
  }
}
