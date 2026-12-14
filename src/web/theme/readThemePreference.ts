import { isThemePreference } from "./isThemePreference";
import { THEME_STORAGE_KEY } from "./THEME_STORAGE_KEY";
import { themeStorage } from "./themeStorage";
import type { ThemePreference } from "./themeTypes";

export function readThemePreference(): ThemePreference {
  const stored = themeStorage()?.getItem(THEME_STORAGE_KEY) ?? null;
  return isThemePreference(stored) ? stored : "system";
}
